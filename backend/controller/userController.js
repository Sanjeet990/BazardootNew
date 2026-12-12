const User = require('../models/User');
const DocumentType = require('../models/DocumentType');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const { UPLOADS_ROOT } = require('../middleware/uploadMiddleware');
const {
  loadCompletenessDictionaries,
  evaluateUserCompleteness,
} = require('../utils/userCompleteness');
const {
  getRegionalScope,
  buildRegionalUserFilter,
  canRegionalManagerAccessUser,
  regionalDenialMessage,
  locationInScope,
} = require('../utils/regionalScope');

/**
 * Returns a denial message when a regional manager (SPM/DPM) may not touch
 * the target user, or null when access is allowed. Global managers
 * (super_admin/admin/customer_support_manager) are never regionally scoped.
 */
function regionalUserGuard(req, target, options = {}) {
  const scope = getRegionalScope(req);
  if (scope.isGlobalManager) return null;
  if (canRegionalManagerAccessUser(scope, target, options)) return null;
  return regionalDenialMessage(scope);
}

function regionalScopeOf(req) {
  return getRegionalScope(req);
}

/**
 * 1. Get all users with search, role filtering, and pagination
 * GET /api/users
 */
async function getUsers(req, res) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 15;
    const search = req.query.search ? req.query.search.trim() : '';
    const roleFilter = req.query.role || 'all';
    const statusFilter = req.query.status || 'all';

    const conditions = [];

    if (search) {
      conditions.push({
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { mobile: { $regex: search, $options: 'i' } },
          { 'sellerStoreAddress.businessName': { $regex: search, $options: 'i' } },
          { 'franchiseOfficeAddress.businessName': { $regex: search, $options: 'i' } },
        ],
      });
    }

    if (roleFilter !== 'all') {
      conditions.push({ roles: roleFilter });
    }

    if (statusFilter !== 'all') {
      conditions.push({ isActive: statusFilter === 'active' });
    }

    // Regional managers (SPM/DPM) only ever see/manage their own region's
    // sellers & franchises (plus DPMs for an SPM). Global managers are
    // unaffected: buildRegionalUserFilter returns {} for them.
    const scope = regionalScopeOf(req);
    if (scope.isRegionalManager) {
      if (roleFilter !== 'all' && !scope.allowedTargetRoles.includes(roleFilter)) {
        conditions.push({ _id: null });
      } else {
        conditions.push(buildRegionalUserFilter(scope));
      }
    } else if (!scope.isGlobalManager) {
      conditions.push({ _id: null });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const total = await User.countDocuments(query);
    const [usersDocs, dictionaries] = await Promise.all([
      User.find(query)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      loadCompletenessDictionaries(),
    ]);

    const users = usersDocs.map((u) => ({
      ...u,
      ...evaluateUserCompleteness(u, dictionaries.rolesByName, dictionaries.docTypesByCode),
    }));

    return res.status(200).json({
      status: 'success',
      data: {
        users,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error('[Get Users Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch users',
    });
  }
}

/**
 * 1b. Get Single User Details by ID
 * GET /api/users/:id
 */
async function getUserById(req, res) {
  try {
    const { id } = req.params;
    const [userDoc, dictionaries] = await Promise.all([
      User.findById(id).select('-password').lean(),
      loadCompletenessDictionaries(),
    ]);
    if (!userDoc) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const guardError = regionalUserGuard(req, userDoc);
    if (guardError) {
      return res.status(403).json({ status: 'fail', message: guardError });
    }

    const user = {
      ...userDoc,
      ...evaluateUserCompleteness(userDoc, dictionaries.rolesByName, dictionaries.docTypesByCode),
    };

    return res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (error) {
    console.error('[Get User Details Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch user details',
    });
  }
}

/**
 * 2. Create User
 * POST /api/users
 */
async function createUser(req, res) {
  try {
    const { name, email, mobile, password, roles = ['customer'], assignedRoles = [] } = req.body;

    if (!name || !email || !mobile || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Name, email, mobile, and password are required',
      });
    }

    // Check duplicate email or mobile
    const existing = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { mobile }],
    });
    if (existing) {
      return res.status(400).json({
        status: 'fail',
        message: 'A user with this email or mobile already exists',
      });
    }

    // Ensure customer role is mandatory
    const userRoles = Array.isArray(roles) ? [...new Set([...roles, 'customer'])] : ['customer'];

    // Regional managers may only onboard manageable roles in their region
    // (SPM: seller/franchise/dpm, DPM: seller/franchise) — never privileged
    // or cross-region roles. Jurisdiction is assigned afterwards through the
    // dedicated jurisdiction/address endpoints, so assignedRoles is dropped.
    const scope = regionalScopeOf(req);
    let safeAssignedRoles = assignedRoles;
    if (scope.isRegionalManager) {
      const requestedRoles = userRoles.filter((r) => r !== 'customer');
      const disallowed = requestedRoles.filter((r) => !scope.allowedTargetRoles.includes(r));
      if (disallowed.length > 0) {
        return res.status(403).json({
          status: 'fail',
          message: `Regional managers can only create ${scope.allowedTargetRoles.join(', ')} users.`,
        });
      }
      safeAssignedRoles = [];
    } else if (!scope.isGlobalManager) {
      return res.status(403).json({ status: 'fail', message: 'Access denied: insufficient permissions.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      mobile: mobile.trim(),
      password,
      roles: userRoles,
      assignedRoles: safeAssignedRoles,
      isActive: true,
      isVerified: { email: true, mobile: true },
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    return res.status(201).json({
      status: 'success',
      message: 'User created successfully',
      data: { user: safeUser },
    });
  } catch (error) {
    console.error('[Create User Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create user',
    });
  }
}

/**
 * 3. Update User
 * PUT /api/users/:id
 */
async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { name, email, mobile, roles, assignedRoles } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    // Regional managers: in-region (or not-yet-geocoded onboarding) targets
    // only, and they can never change roles through this endpoint.
    const scope = regionalScopeOf(req);
    if (!scope.isGlobalManager) {
      const guardError = regionalUserGuard(req, user, { allowUnassigned: true });
      if (guardError) {
        return res.status(403).json({ status: 'fail', message: guardError });
      }
      if (roles && Array.isArray(roles)) {
        const nextRoles = [...new Set([...roles, 'customer'])].sort().join(',');
        const currentRoles = [...new Set([...user.roles, 'customer'])].sort().join(',');
        if (nextRoles !== currentRoles) {
          return res.status(403).json({
            status: 'fail',
            message: 'Regional managers cannot change user roles. Contact an Admin.',
          });
        }
      }
      if (assignedRoles) {
        return res.status(403).json({
          status: 'fail',
          message: 'Regional managers cannot edit assigned roles directly. Use jurisdiction management instead.',
        });
      }
    }

    if (name) user.name = name.trim();
    if (email) user.email = email.toLowerCase().trim();
    if (mobile) user.mobile = mobile.trim();
    if (assignedRoles) user.assignedRoles = assignedRoles;

    if (roles && Array.isArray(roles)) {
      // Retain mandatory customer role
      user.roles = [...new Set([...roles, 'customer'])];
    }

    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;

    return res.status(200).json({
      status: 'success',
      message: 'User updated successfully',
      data: { user: safeUser },
    });
  } catch (error) {
    console.error('[Update User Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user',
    });
  }
}

/**
 * 4. Ban / Unban User (Toggle isActive)
 * PATCH /api/users/:id/ban
 */
async function toggleBanUser(req, res) {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    // Prevent banning own account
    if (req.user && req.user._id.toString() === id) {
      return res.status(400).json({
        status: 'fail',
        message: 'You cannot ban or deactivate your own account',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const guardError = regionalUserGuard(req, user);
    if (guardError) {
      return res.status(403).json({ status: 'fail', message: guardError });
    }

    user.isActive = typeof isActive === 'boolean' ? isActive : !user.isActive;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: user.isActive ? 'User account has been unbanned' : 'User account has been banned',
      data: { user: { _id: user._id, isActive: user.isActive } },
    });
  } catch (error) {
    console.error('[Toggle Ban User Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user status',
    });
  }
}

/**
 * 5. Update Roles
 * PATCH /api/users/:id/roles
 */
async function updateUserRoles(req, res) {
  try {
    const { id } = req.params;
    const { roles } = req.body;

    if (!roles || !Array.isArray(roles)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Roles array is required',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    // Retain mandatory customer role
    user.roles = [...new Set([...roles, 'customer'])];
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'User roles updated successfully',
      data: { user: { _id: user._id, roles: user.roles } },
    });
  } catch (error) {
    console.error('[Update User Roles Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user roles',
    });
  }
}

/**
 * 6. Delete User
 * DELETE /api/users/:id
 */
async function deleteUser(req, res) {
  try {
    const { id } = req.params;

    // Prevent deleting self
    if (req.user && req.user._id.toString() === id) {
      return res.status(400).json({
        status: 'fail',
        message: 'You cannot delete your own account',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    // Regional managers may only delete in-scope sellers/franchises
    // (and DPMs, for an SPM). Global-manager behaviour is unchanged.
    const guardError = regionalUserGuard(req, user);
    if (guardError) {
      return res.status(403).json({ status: 'fail', message: guardError });
    }

    // Prevent deleting last super admin
    if (user.roles.includes('super_admin')) {
      const superAdminCount = await User.countDocuments({ roles: 'super_admin' });
      if (superAdminCount <= 1) {
        return res.status(400).json({
          status: 'fail',
          message: 'Cannot delete the only Super Admin in the system',
        });
      }
    }

    await User.deleteOne({ _id: id });

    return res.status(200).json({
      status: 'success',
      message: 'User deleted successfully',
      data: { id },
    });
  } catch (error) {
    console.error('[Delete User Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete user',
    });
  }
}

/**
 * 7. Update User States Jurisdiction (For SPM - State Project Manager)
 * PUT /api/users/:id/states
 */
async function updateUserStates(req, res) {
  try {
    const { id } = req.params;
    const { states = [] } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    if (!user.roles.includes('spm')) {
      return res.status(400).json({
        status: 'fail',
        message: 'User does not hold the SPM (State Project Manager) role',
      });
    }

    const cleanStates = Array.isArray(states)
      ? [...new Set(states.map((s) => String(s).trim()).filter(Boolean))]
      : [];

    user.assignedStates = cleanStates;

    // Synchronize into assignedRoles
    if (!user.assignedRoles) user.assignedRoles = [];
    const spmIdx = user.assignedRoles.findIndex((r) => r.role === 'spm');
    if (spmIdx >= 0) {
      if (!user.assignedRoles[spmIdx].jurisdiction) user.assignedRoles[spmIdx].jurisdiction = {};
      user.assignedRoles[spmIdx].jurisdiction.state = cleanStates.join(', ');
    } else {
      user.assignedRoles.push({
        role: 'spm',
        department: 'regional_operations',
        jurisdiction: {
          state: cleanStates.join(', '),
        },
        isActive: true,
      });
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: `Assigned ${cleanStates.length} state(s) to ${user.name}`,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          assignedStates: user.assignedStates,
          assignedRoles: user.assignedRoles,
        },
      },
    });
  } catch (error) {
    console.error('[Update User States Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user assigned states',
    });
  }
}

/**
 * 8. Update User Districts Jurisdiction (For DPM - District Project Manager)
 * PUT /api/users/:id/districts
 */
async function updateUserDistricts(req, res) {
  try {
    const { id } = req.params;
    const { districts = [] } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    if (!user.roles.includes('dpm')) {
      return res.status(400).json({
        status: 'fail',
        message: 'User does not hold the DPM (District Project Manager) role',
      });
    }

    // SPM -> DPM management: an SPM may (re)assign districts only inside
    // their own assigned state(s), and only for DPMs already in that scope
    // (or DPMs with no districts assigned yet).
    {
      const scope = regionalScopeOf(req);
      if (!scope.isGlobalManager) {
        if (scope.role !== 'spm') {
          return res.status(403).json({
            status: 'fail',
            message: 'Only an Admin or the SPM of that state can assign DPM districts.',
          });
        }
        const guardError = regionalUserGuard(req, user, { allowUnassigned: true });
        if (guardError) {
          return res.status(403).json({ status: 'fail', message: guardError });
        }
        const outside = (Array.isArray(districts) ? districts : []).filter(
          (d) => d && d.state && !locationInScope(scope, d.state, '')
        );
        if (outside.length > 0) {
          return res.status(403).json({
            status: 'fail',
            message: 'SPMs can only assign districts within their assigned state(s).',
          });
        }
      }
    }

    // Normalize districts array: array of { state, district }
    const cleanDistricts = (Array.isArray(districts) ? districts : [])
      .map((item) => {
        if (item && item.state && item.district) {
          return {
            state: String(item.state).trim(),
            district: String(item.district).trim(),
          };
        }
        return null;
      })
      .filter(Boolean);

    user.assignedDistricts = cleanDistricts;

    // Synchronize into assignedRoles
    if (!user.assignedRoles) user.assignedRoles = [];
    const dpmIdx = user.assignedRoles.findIndex((r) => r.role === 'dpm');
    const districtSummary = cleanDistricts.map((d) => `${d.district} (${d.state})`).join(', ');
    if (dpmIdx >= 0) {
      if (!user.assignedRoles[dpmIdx].jurisdiction) user.assignedRoles[dpmIdx].jurisdiction = {};
      user.assignedRoles[dpmIdx].jurisdiction.district = districtSummary;
    } else {
      user.assignedRoles.push({
        role: 'dpm',
        department: 'regional_operations',
        jurisdiction: {
          district: districtSummary,
        },
        isActive: true,
      });
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: `Assigned ${cleanDistricts.length} district(s) to ${user.name}`,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          assignedDistricts: user.assignedDistricts,
          assignedRoles: user.assignedRoles,
        },
      },
    });
  } catch (error) {
    console.error('[Update User Districts Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user assigned districts',
    });
  }
}

/**
 * 9. Get Single User By ID
 * GET /api/users/:id
 */
async function getUserById(req, res) {
  try {
    const { id } = req.params;

    const [userDoc, dictionaries] = await Promise.all([
      User.findById(id).select('-password').lean(),
      loadCompletenessDictionaries(),
    ]);
    if (!userDoc) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const guardError = regionalUserGuard(req, userDoc);
    if (guardError) {
      return res.status(403).json({ status: 'fail', message: guardError });
    }

    const user = {
      ...userDoc,
      ...evaluateUserCompleteness(userDoc, dictionaries.rolesByName, dictionaries.docTypesByCode),
    };

    return res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (error) {
    console.error('[Get User By ID Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to retrieve user',
    });
  }
}

/**
 * 10. Upload Document on Behalf of User
 * POST /api/users/:id/documents/:code
 */
async function uploadUserDocument(req, res) {
  const safeUnlink = (filePath) => {
    try {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (e) {
      console.warn('[Upload Cleanup Warning]:', e.message);
    }
  };

  try {
    const { id, code } = req.params;
    const docCode = String(code || '').toLowerCase().trim();

    if (!req.file) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please attach a document file to upload',
      });
    }

    if (!docCode) {
      safeUnlink(req.file.path);
      return res.status(400).json({
        status: 'fail',
        message: 'Document type code is required',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      safeUnlink(req.file.path);
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const docGuardError = regionalUserGuard(req, user, { allowUnassigned: true });
    if (docGuardError) {
      safeUnlink(req.file.path);
      return res.status(403).json({ status: 'fail', message: docGuardError });
    }

    const docType = await DocumentType.findOne({ code: docCode });
    if (!docType) {
      safeUnlink(req.file.path);
      return res.status(404).json({
        status: 'fail',
        message: `Document type '${docCode}' not found`,
      });
    }

    if (!Array.isArray(user.documents)) {
      user.documents = [];
    }

    // Remove previous uploaded file for this document code if replacing
    const existingIdx = user.documents.findIndex((d) => d.code === docCode);
    if (existingIdx >= 0) {
      const oldRelPath = user.documents[existingIdx].filePath;
      if (oldRelPath) {
        const oldAbsPath = path.resolve(UPLOADS_ROOT, oldRelPath);
        if (oldAbsPath.startsWith(UPLOADS_ROOT + path.sep)) {
          safeUnlink(oldAbsPath);
        }
      }
    }

    const relativePath = path.relative(UPLOADS_ROOT, req.file.path).replace(/\\/g, '/');
    const docEntry = {
      code: docCode,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      filePath: relativePath,
      uploadedAt: new Date(),
      uploadedBy: req.user?._id || null,
    };

    if (existingIdx >= 0) {
      user.documents[existingIdx] = docEntry;
    } else {
      user.documents.push(docEntry);
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: `${docType.name} uploaded successfully for ${user.name}`,
      data: {
        document: docEntry,
        documents: user.documents,
      },
    });
  } catch (error) {
    if (req.file?.path) {
      safeUnlink(req.file.path);
    }
    console.error('[Upload User Document Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to upload user document',
    });
  }
}

/**
 * 11. View / Stream Uploaded User Document
 * GET /api/users/:id/documents/:code/view
 */
async function viewUserDocument(req, res) {
  try {
    const { id, code } = req.params;
    const docCode = String(code || '').toLowerCase().trim();

    const user = await User.findById(id).select('name documents roles sellerStoreAddress franchiseOfficeAddress assignedDistricts assignedStates');
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    const docViewGuardError = regionalUserGuard(req, user, { allowUnassigned: true });
    if (docViewGuardError) {
      return res.status(403).json({ status: 'fail', message: docViewGuardError });
    }

    const doc = (user.documents || []).find((d) => d.code === docCode);
    if (!doc || !doc.filePath) {
      return res.status(404).json({
        status: 'fail',
        message: 'Document has not been uploaded yet',
      });
    }

    const absPath = path.resolve(UPLOADS_ROOT, doc.filePath);
    if (!absPath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(absPath)) {
      return res.status(404).json({
        status: 'fail',
        message: 'Uploaded document file is missing on server',
      });
    }

    const safeOriginalName = (doc.originalName || doc.fileName || 'document').replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${safeOriginalName}"`);

    return res.sendFile(absPath);
  } catch (error) {
    console.error('[View User Document Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to retrieve user document',
    });
  }
}

/**
 * 12. Update Seller Serviceable Areas (All India, States, Districts, or Pin Codes)
 * PUT /api/users/:id/seller-areas
 */
async function updateSellerAreas(req, res) {
  try {
    const { id } = req.params;
    const { isAllIndia = false, states = [], districts = [], pincodes = [] } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    if (!user.roles.includes('seller')) {
      return res.status(400).json({
        status: 'fail',
        message: 'User does not hold the Seller role',
      });
    }

    const sellerAreasGuard = regionalUserGuard(req, user, { allowUnassigned: true });
    if (sellerAreasGuard) {
      return res.status(403).json({ status: 'fail', message: sellerAreasGuard });
    }

    const cleanIsAllIndia = Boolean(isAllIndia);

    const cleanStates = cleanIsAllIndia
      ? []
      : [...new Set((Array.isArray(states) ? states : []).map((s) => String(s).trim()).filter(Boolean))];

    const districtSeen = new Set();
    const cleanDistricts = cleanIsAllIndia
      ? []
      : (Array.isArray(districts) ? districts : [])
          .map((item) => {
            if (item && item.state && item.district) {
              const st = String(item.state).trim();
              const dist = String(item.district).trim();
              const key = `${st.toLowerCase()}::${dist.toLowerCase()}`;
              if (!st || !dist || districtSeen.has(key)) return null;
              districtSeen.add(key);
              return { state: st, district: dist };
            }
            return null;
          })
          .filter(Boolean);

    const rawPincodes = cleanIsAllIndia
      ? []
      : (Array.isArray(pincodes) ? pincodes : []).map((p) => String(p).trim()).filter(Boolean);

    const invalidPincodes = rawPincodes.filter((p) => !/^[1-9][0-9]{5}$/.test(p));
    if (invalidPincodes.length > 0) {
      return res.status(400).json({
        status: 'fail',
        message: `Invalid 6-digit Indian PIN code(s): ${invalidPincodes.slice(0, 5).join(', ')}`,
      });
    }

    const cleanPincodes = [...new Set(rawPincodes)];

    user.sellerServiceAreas = {
      isAllIndia: cleanIsAllIndia,
      states: cleanStates,
      districts: cleanDistricts,
      pincodes: cleanPincodes,
    };

    // Synchronize summary into assignedRoles for seller role
    if (!user.assignedRoles) user.assignedRoles = [];
    const sellerIdx = user.assignedRoles.findIndex((r) => r.role === 'seller');
    const summaryParts = [];
    if (cleanIsAllIndia) {
      summaryParts.push('All India');
    } else {
      if (cleanStates.length > 0) summaryParts.push(`${cleanStates.length} State(s)`);
      if (cleanDistricts.length > 0) summaryParts.push(`${cleanDistricts.length} District(s)`);
      if (cleanPincodes.length > 0) summaryParts.push(`${cleanPincodes.length} PIN(s)`);
    }
    const sellerSummary = summaryParts.join(', ');

    if (sellerIdx >= 0) {
      if (!user.assignedRoles[sellerIdx].jurisdiction) {
        user.assignedRoles[sellerIdx].jurisdiction = {};
      }
      user.assignedRoles[sellerIdx].jurisdiction.state = cleanIsAllIndia
        ? 'All India'
        : cleanStates.join(', ');
      user.assignedRoles[sellerIdx].jurisdiction.district = cleanDistricts
        .map((d) => `${d.district} (${d.state})`)
        .join(', ');
    } else {
      user.assignedRoles.push({
        role: 'seller',
        department: 'commercial',
        jurisdiction: {
          state: cleanIsAllIndia ? 'All India' : cleanStates.join(', '),
          district: cleanDistricts.map((d) => `${d.district} (${d.state})`).join(', '),
        },
        isActive: true,
      });
    }

    await user.save({ validateBeforeSave: false });

    const responseMsg = cleanIsAllIndia
      ? `Assigned All India service coverage to ${user.name}`
      : sellerSummary
      ? `Updated serviceable areas (${sellerSummary}) for ${user.name}`
      : `Cleared serviceable areas for ${user.name}`;

    return res.status(200).json({
      status: 'success',
      message: responseMsg,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          sellerServiceAreas: user.sellerServiceAreas,
          assignedRoles: user.assignedRoles,
        },
      },
    });
  } catch (error) {
    console.error('[Update Seller Areas Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update seller serviceable areas',
    });
  }
}

/**
 * 13. Update Franchise Geofence Service Area (GeoJSON Polygon)
 * PUT /api/users/:id/franchise-area
 */
async function updateFranchiseArea(req, res) {
  try {
    const { id } = req.params;
    const {
      name = '',
      searchLocation = '',
      coordinates = [],
      center = null,
      areaSqKm = 0,
    } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    if (!user.roles.includes('franchise')) {
      return res.status(400).json({
        status: 'fail',
        message: 'User does not hold the Franchise role',
      });
    }

    const franchiseAreaGuard = regionalUserGuard(req, user, { allowUnassigned: true });
    if (franchiseAreaGuard) {
      return res.status(403).json({ status: 'fail', message: franchiseAreaGuard });
    }

    const rawPoints = Array.isArray(coordinates) ? coordinates : [];

    // Clearing geofence if empty array submitted
    if (rawPoints.length === 0) {
      user.franchiseServiceArea = {
        name: '',
        searchLocation: '',
        center: { lat: null, lng: null },
        areaSqKm: 0,
        geometry: undefined,
        updatedAt: new Date(),
      };

      if (Array.isArray(user.assignedRoles)) {
        const franchiseIdx = user.assignedRoles.findIndex((r) => r.role === 'franchise');
        if (franchiseIdx >= 0 && user.assignedRoles[franchiseIdx].jurisdiction) {
          user.assignedRoles[franchiseIdx].jurisdiction.franchiseCode = '';
        }
      }

      await user.save({ validateBeforeSave: false });

      return res.status(200).json({
        status: 'success',
        message: `Cleared franchise geofence service area for ${user.name}`,
        data: {
          user: {
            _id: user._id,
            name: user.name,
            franchiseServiceArea: user.franchiseServiceArea,
            assignedRoles: user.assignedRoles,
          },
        },
      });
    }

    // Normalize input points: supports [{ lat, lng }] or GeoJSON [[lng, lat]]
    const ring = rawPoints
      .map((pt) => {
        if (Array.isArray(pt) && pt.length >= 2) {
          const lng = Number(pt[0]);
          const lat = Number(pt[1]);
          return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
        }
        if (pt && typeof pt === 'object') {
          const lat = Number(pt.lat);
          const lng = Number(pt.lng);
          return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
        }
        return null;
      })
      .filter(Boolean);

    // Validate coordinate bounds
    const hasOutOfBounds = ring.some(
      ([lng, lat]) => lat < -90 || lat > 90 || lng < -180 || lng > 180
    );
    if (hasOutOfBounds) {
      return res.status(400).json({
        status: 'fail',
        message: 'Polygon contains out-of-bounds latitude/longitude coordinates',
      });
    }

    // Remove trailing closing duplicate if present so we can count distinct vertices
    if (
      ring.length >= 2 &&
      ring[0][0] === ring[ring.length - 1][0] &&
      ring[0][1] === ring[ring.length - 1][1]
    ) {
      ring.pop();
    }

    if (ring.length < 3) {
      return res.status(400).json({
        status: 'fail',
        message: 'Geofence polygon must have at least 3 distinct boundary points',
      });
    }

    // Compute centroid from distinct vertices
    const centroid =
      center && Number.isFinite(Number(center.lat)) && Number.isFinite(Number(center.lng))
        ? { lat: Number(center.lat), lng: Number(center.lng) }
        : {
            lat: Number((ring.reduce((sum, p) => sum + p[1], 0) / ring.length).toFixed(6)),
            lng: Number((ring.reduce((sum, p) => sum + p[0], 0) / ring.length).toFixed(6)),
          };

    // Close the GeoJSON ring
    ring.push([ring[0][0], ring[0][1]]);

    const cleanName = String(name || searchLocation || 'Franchise Service Zone').trim();
    const cleanSearch = String(searchLocation || '').trim();
    const cleanArea = Number.isFinite(Number(areaSqKm)) ? Math.max(0, Number(areaSqKm)) : 0;

    user.franchiseServiceArea = {
      name: cleanName,
      searchLocation: cleanSearch,
      center: centroid,
      areaSqKm: cleanArea,
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
      updatedAt: new Date(),
    };

    // Sync summary into assignedRoles
    if (!user.assignedRoles) user.assignedRoles = [];
    const franchiseIdx = user.assignedRoles.findIndex((r) => r.role === 'franchise');
    const summaryText = cleanArea > 0 ? `${cleanName} (${cleanArea.toFixed(2)} km²)` : cleanName;

    if (franchiseIdx >= 0) {
      if (!user.assignedRoles[franchiseIdx].jurisdiction) {
        user.assignedRoles[franchiseIdx].jurisdiction = {};
      }
      user.assignedRoles[franchiseIdx].jurisdiction.franchiseCode = summaryText;
    } else {
      user.assignedRoles.push({
        role: 'franchise',
        department: 'commercial',
        jurisdiction: {
          franchiseCode: summaryText,
        },
        isActive: true,
      });
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: `Saved franchise geofence '${cleanName}' for ${user.name}`,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          franchiseServiceArea: user.franchiseServiceArea,
          assignedRoles: user.assignedRoles,
        },
      },
    });
  } catch (error) {
    console.error('[Update Franchise Area Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update franchise geofence service area',
    });
  }
}

/**
 * @desc    Update per-user wallet settings (override global enable/disable & optional balance adjustment)
 * @route   PATCH /api/users/:id/wallet
 * @access  Private (Super Admin, Admin)
 */
async function updateUserWalletSettings(req, res) {
  try {
    const { id } = req.params;
    const { walletEnabled, adjustAmount, note } = req.body || {};

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    if (walletEnabled === null || walletEnabled === 'inherit' || walletEnabled === '') {
      user.walletEnabled = null;
    } else if (typeof walletEnabled === 'boolean') {
      user.walletEnabled = walletEnabled;
    } else if (walletEnabled === 'true' || walletEnabled === 'false') {
      user.walletEnabled = walletEnabled === 'true';
    }

    const delta = Number(adjustAmount || 0);
    if (Number.isFinite(delta) && delta !== 0) {
      const nextBalance = Math.round((Number(user.walletBalance || 0) + delta) * 100) / 100;
      if (nextBalance < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Adjustment would result in negative wallet balance.',
        });
      }
      user.walletBalance = nextBalance;
      const WalletTransaction = require('../models/WalletTransaction');
      await WalletTransaction.create({
        userId: user._id,
        type: delta > 0 ? 'credit' : 'debit',
        amount: Math.abs(delta),
        balanceAfter: nextBalance,
        purpose: 'admin_adjustment',
        status: 'completed',
        paymentMethod: 'admin',
        note: String(note || `Admin wallet adjustment by ${req.user?.name || 'Admin'}`).trim(),
        createdBy: req.user._id,
      });
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'User wallet settings updated successfully.',
      data: {
        user: {
          _id: user._id,
          walletBalance: user.walletBalance,
          walletEnabled: user.walletEnabled,
        },
      },
    });
  } catch (error) {
    console.error('[Update User Wallet Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user wallet settings.',
    });
  }
}

/**
 * 14. Update User Password (admin-set new password)
 * PATCH /api/users/:id/password
 *
 * Restricted to Super Admin, Admin, and Customer Support Manager.
 * The password is hashed by the User schema pre-save hook.
 */
async function updateUserPassword(req, res) {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password || typeof password !== 'string' || password.length < 5) {
      return res.status(400).json({
        status: 'fail',
        message: 'Password must be at least 5 characters',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    // Assigning a new value marks the password as modified,
    // so the pre-save hook hashes it with bcrypt (10 salt rounds).
    user.password = password;
    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'User password updated successfully',
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
        },
      },
    });
  } catch (error) {
    console.error('[Update User Password Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update user password',
    });
  }
}

/**
 * 15. Mark User Email/Mobile as Verified (admin action)
 * PATCH /api/users/:id/verify
 *
 * Restricted to Super Admin, Admin, and Customer Support Manager.
 * Body: { email?: boolean, mobile?: boolean } (at least one required)
 */
async function verifyUserContact(req, res) {
  try {
    const { id } = req.params;
    const { email, mobile } = req.body || {};

    const wantsEmail = typeof email === 'boolean';
    const wantsMobile = typeof mobile === 'boolean';
    if (!wantsEmail && !wantsMobile) {
      return res.status(400).json({
        status: 'fail',
        message: 'Provide email and/or mobile verification flag (boolean)',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }

    // Handle legacy/invalid shapes (e.g. boolean) safely.
    const current =
      user.isVerified && typeof user.isVerified === 'object' && !Array.isArray(user.isVerified)
        ? user.isVerified
        : { email: false, mobile: false };

    const nextVerified = {
      email: wantsEmail ? email : Boolean(current.email),
      mobile: wantsMobile ? mobile : Boolean(current.mobile),
    };

    user.isVerified = nextVerified;
    user.markModified('isVerified');
    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'User verification status updated successfully',
      data: {
        user: {
          _id: user._id,
          isVerified: user.isVerified,
        },
      },
    });
  } catch (error) {
    console.error('[Verify User Contact Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update verification status',
    });
  }
}

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserPassword,
  verifyUserContact,
  toggleBanUser,
  updateUserRoles,
  updateUserStates,
  updateUserDistricts,
  updateSellerAreas,
  updateFranchiseArea,
  updateUserWalletSettings,
  deleteUser,
  uploadUserDocument,
  viewUserDocument,
};
