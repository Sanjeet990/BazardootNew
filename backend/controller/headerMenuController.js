const mongoose = require('mongoose');
const HeaderMenu = require('../models/HeaderMenu');
const State = require('../models/State');
const User = require('../models/User');
const { sendNotification } = require('../utils/notificationService');

const GLOBAL_MANAGER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
const REGIONAL_MANAGER_ROLES = ['spm', 'dpm'];
const ALL_ALLOWED_ROLES = [...GLOBAL_MANAGER_ROLES, ...REGIONAL_MANAGER_ROLES];

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const pincodeGeoCache = new Map();

async function resolveIndiaPincode(pincode) {
  const clean = String(pincode || '').trim();
  if (!/^\d{6}$/.test(clean)) return null;
  if (pincodeGeoCache.has(clean)) return pincodeGeoCache.get(clean);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
        clean
      )}&country=India&format=json&addressdetails=1`,
      {
        headers: { 'User-Agent': 'BazardootApp/1.0' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const addr = json?.[0]?.address;
      if (addr) {
        const resolved = {
          district: String(addr.state_district || addr.county || '')
            .trim()
            .replace(/\s+district$/i, '')
            .trim(),
          state: String(addr.state || '').trim(),
        };
        pincodeGeoCache.set(clean, resolved);
        return resolved;
      }
    }
  } catch {
    // Ignore external geocoder errors
  }
  return null;
}

function getEffectiveActiveRole(req) {
  const userRoles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const headerRole = String(req.headers['x-active-role'] || '').trim().toLowerCase();

  if (headerRole && userRoles.includes(headerRole)) {
    return headerRole;
  }

  for (const r of ALL_ALLOWED_ROLES) {
    if (userRoles.includes(r)) return r;
  }

  return userRoles[0] || 'customer';
}

function isGlobalManager(role) {
  return GLOBAL_MANAGER_ROLES.includes(role);
}

function getUserJurisdictions(user) {
  const spmStatesMap = new Map();
  const addSpmState = (s) => {
    const trimmed = String(s || '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!spmStatesMap.has(key)) spmStatesMap.set(key, trimmed);
  };

  if (Array.isArray(user?.assignedStates)) {
    user.assignedStates.forEach(addSpmState);
  }
  if (Array.isArray(user?.assignedRoles)) {
    user.assignedRoles.forEach((ar) => {
      if (ar?.role === 'spm' && ar?.isActive !== false && ar?.jurisdiction?.state) {
        addSpmState(ar.jurisdiction.state);
      }
    });
  }

  const dpmDistrictsMap = new Map();
  const addDpmDistrict = (state, district) => {
    const s = String(state || '').trim();
    const d = String(district || '').trim();
    if (!s || !d) return;
    const key = `${s.toLowerCase()}::${d.toLowerCase()}`;
    if (!dpmDistrictsMap.has(key)) dpmDistrictsMap.set(key, { state: s, district: d });
  };

  if (Array.isArray(user?.assignedDistricts)) {
    user.assignedDistricts.forEach((item) => addDpmDistrict(item?.state, item?.district));
  }
  if (Array.isArray(user?.assignedRoles)) {
    user.assignedRoles.forEach((ar) => {
      if (ar?.role === 'dpm' && ar?.isActive !== false && ar?.jurisdiction?.state && ar?.jurisdiction?.district) {
        addDpmDistrict(ar.jurisdiction.state, ar.jurisdiction.district);
      }
    });
  }

  return {
    spmStates: Array.from(spmStatesMap.values()),
    dpmDistricts: Array.from(dpmDistrictsMap.values()),
  };
}

function sanitizeMenuItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .filter((item) => item && String(item.label || '').trim() && String(item.target || '').trim())
    .map((item, idx) => ({
      id: String(item.id || `hm_${Date.now()}_${idx}`).trim(),
      label: String(item.label).trim().slice(0, 80),
      type: ['internal', 'page', 'custom'].includes(item.type) ? item.type : 'internal',
      target: String(item.target).trim().slice(0, 500),
      openInNewTab: Boolean(item.openInNewTab),
    }));
}

async function notifyApprovers({ actorId, menu, isUpdate = false }) {
  try {
    const approvers = await User.find({
      roles: { $in: GLOBAL_MANAGER_ROLES },
      isActive: true,
    })
      .select('_id')
      .lean();

    const recipientIds = approvers.map((u) => u._id);
    if (recipientIds.length === 0) return;

    const scopeLabel =
      menu.scope === 'district'
        ? `${menu.district}, ${menu.state}`
        : menu.scope === 'state'
        ? menu.state
        : 'Global';

    await sendNotification({
      recipients: recipientIds,
      actorId,
      type: 'header_menu_approval_request',
      title: isUpdate ? 'Header Menu Update Pending Approval' : 'New Header Menu Pending Approval',
      message: `Header menu "${menu.title}" (${menu.scope.toUpperCase()}: ${scopeLabel}) requires your review.`,
      entityType: 'HeaderMenu',
      entityId: menu._id,
      actionUrl: '#dashboard/header_menu_requests',
      excludeActor: true,
      metadata: {
        headerMenuId: menu._id.toString(),
        scope: menu.scope,
        state: menu.state,
        district: menu.district,
      },
    });
  } catch (err) {
    console.error('notifyApprovers Error:', err);
  }
}

function validateScopeForRole({ activeRole, user, scope, state, district }) {
  if (!['global', 'state', 'district'].includes(scope)) {
    return 'Invalid header menu scope.';
  }
  if (scope === 'state' && !state) {
    return 'State is required for a state header menu.';
  }
  if (scope === 'district' && (!state || !district)) {
    return 'Both state and district are required for a district header menu.';
  }
  if (isGlobalManager(activeRole)) return null;

  const { spmStates, dpmDistricts } = getUserJurisdictions(user);

  if (activeRole === 'spm') {
    if (scope !== 'state') return 'SPM can only create or manage state header menus.';
    const allowed = spmStates.some((s) => s.toLowerCase() === state.toLowerCase());
    if (!allowed) return `You are not assigned to manage state "${state}".`;
    return null;
  }

  if (activeRole === 'dpm') {
    if (scope !== 'district') return 'DPM can only create or manage district header menus.';
    const allowed = dpmDistricts.some(
      (d) => d.state.toLowerCase() === state.toLowerCase() && d.district.toLowerCase() === district.toLowerCase()
    );
    if (!allowed) return `You are not assigned to manage district "${district}, ${state}".`;
    return null;
  }

  return 'Your active role is not authorized to manage header menus.';
}

/**
 * @desc    Resolve active storefront header menu (District > State > Global), or preview draft
 * @route   GET /api/header-menus/storefront
 * @access  Public (previewId requires authenticated management role)
 */
const getStorefrontHeaderMenu = async (req, res) => {
  try {
    const { state = '', district = '', city = '', pincode = '', previewId = '' } = req.query;

    if (previewId) {
      if (!mongoose.Types.ObjectId.isValid(previewId)) {
        return res.status(400).json({ success: false, message: 'Invalid preview header menu ID.' });
      }
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required to preview header menu.' });
      }

      const activeRole = getEffectiveActiveRole(req);
      if (!ALL_ALLOWED_ROLES.includes(activeRole)) {
        return res.status(403).json({ success: false, message: 'You are not authorized to preview header menus.' });
      }

      const menu = await HeaderMenu.findById(previewId).lean();
      if (!menu) {
        return res.status(404).json({ success: false, message: 'Header menu not found.' });
      }

      if (!isGlobalManager(activeRole) && menu.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'You can only preview your own header menus.' });
      }

      return res.json({
        success: true,
        isPreview: true,
        data: {
          _id: menu._id,
          title: menu.title,
          scope: menu.scope,
          state: menu.state,
          district: menu.district,
          status: menu.status,
          isActive: menu.isActive,
          items: menu.draftItems || [],
        },
      });
    }

    const normalizePlace = (val = '') =>
      String(val || '')
        .trim()
        .replace(/\s+district$/i, '')
        .trim();

    const districtCandidates = Array.from(
      new Set([normalizePlace(district), normalizePlace(city)].filter(Boolean))
    );
    let cleanState = String(state || '').trim();
    let matched = null;

    const tryDistrictMatch = async (candidates, stateName) => {
      for (const candidate of candidates) {
        if (stateName) {
          const hit = await HeaderMenu.findOne({
            scope: 'district',
            district: new RegExp(`^${escapeRegex(candidate)}$`, 'i'),
            state: new RegExp(`^${escapeRegex(stateName)}$`, 'i'),
            isActive: true,
            publishedAt: { $ne: null },
          })
            .sort({ publishedAt: -1, updatedAt: -1 })
            .lean();
          if (hit) return hit;
        }
        const hitNoState = await HeaderMenu.findOne({
          scope: 'district',
          district: new RegExp(`^${escapeRegex(candidate)}$`, 'i'),
          isActive: true,
          publishedAt: { $ne: null },
        })
          .sort({ publishedAt: -1, updatedAt: -1 })
          .lean();
        if (hitNoState) return hitNoState;
      }
      return null;
    };

    matched = await tryDistrictMatch(districtCandidates, cleanState);

    if (!matched && pincode) {
      const geo = await resolveIndiaPincode(pincode);
      if (geo) {
        if (!cleanState && geo.state) cleanState = geo.state;
        if (geo.district) {
          matched = await tryDistrictMatch([geo.district], cleanState);
        }
      }
    }

    if (!matched && !cleanState && districtCandidates.length > 0) {
      const stateDoc = await State.findOne({
        districts: new RegExp(`^${escapeRegex(districtCandidates[0])}$`, 'i'),
        isActive: true,
      })
        .select('name')
        .lean();
      if (stateDoc?.name) {
        cleanState = stateDoc.name;
      }
    }

    if (!matched && cleanState) {
      matched = await HeaderMenu.findOne({
        scope: 'state',
        state: new RegExp(`^${escapeRegex(cleanState)}$`, 'i'),
        isActive: true,
        publishedAt: { $ne: null },
      })
        .sort({ publishedAt: -1, updatedAt: -1 })
        .lean();
    }

    if (!matched) {
      matched = await HeaderMenu.findOne({
        scope: 'global',
        isActive: true,
        publishedAt: { $ne: null },
      })
        .sort({ publishedAt: -1, updatedAt: -1 })
        .lean();
    }

    if (!matched) {
      return res.json({ success: true, isPreview: false, data: null });
    }

    return res.json({
      success: true,
      isPreview: false,
      data: {
        _id: matched._id,
        title: matched.title,
        scope: matched.scope,
        state: matched.state,
        district: matched.district,
        items: matched.publishedItems || [],
      },
    });
  } catch (err) {
    console.error('getStorefrontHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load storefront header menu.' });
  }
};

const getMyJurisdictions = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);

    if (isGlobalManager(activeRole)) {
      const states = await State.find({ isActive: true }).select('name code districts').sort({ name: 1 }).lean();
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: true,
          allowedScopes: ['global', 'state', 'district'],
          states,
        },
      });
    }

    const { spmStates, dpmDistricts } = getUserJurisdictions(req.user);

    if (activeRole === 'spm') {
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: false,
          allowedScopes: ['state'],
          assignedStates: spmStates,
          assignedDistricts: [],
        },
      });
    }

    if (activeRole === 'dpm') {
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: false,
          allowedScopes: ['district'],
          assignedStates: [],
          assignedDistricts: dpmDistricts,
        },
      });
    }

    return res.status(403).json({ success: false, message: 'Role not authorized for header menu management.' });
  } catch (err) {
    console.error('getMyJurisdictions Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load jurisdictions.' });
  }
};

const getHeaderMenus = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const scope = String(req.query.scope || '').trim();
    const status = String(req.query.status || '').trim();

    const filter = {};
    if (!isGlobalManager(activeRole)) {
      filter.createdBy = req.user._id;
    }

    if (scope && ['global', 'state', 'district'].includes(scope)) filter.scope = scope;
    if (status && ['pending', 'approved', 'denied'].includes(status)) filter.status = status;
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { state: rx }, { district: rx }];
    }

    const [items, total] = await Promise.all([
      HeaderMenu.find(filter)
        .populate('createdBy', 'name email mobile roles')
        .populate('reviewedBy', 'name email')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      HeaderMenu.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('getHeaderMenus Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load header menus.' });
  }
};

const getHeaderMenuRequests = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const scope = String(req.query.scope || '').trim();
    const status = String(req.query.status || 'pending').trim();

    const filter = {
      creatorRole: { $in: REGIONAL_MANAGER_ROLES },
    };

    if (status && status !== 'all' && ['pending', 'approved', 'denied'].includes(status)) filter.status = status;
    if (scope && ['state', 'district'].includes(scope)) filter.scope = scope;
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { state: rx }, { district: rx }];
    }

    const [items, total, pendingCount, approvedCount, deniedCount] = await Promise.all([
      HeaderMenu.find(filter)
        .populate('createdBy', 'name email mobile roles')
        .populate('reviewedBy', 'name email')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      HeaderMenu.countDocuments(filter),
      HeaderMenu.countDocuments({ creatorRole: { $in: REGIONAL_MANAGER_ROLES }, status: 'pending' }),
      HeaderMenu.countDocuments({ creatorRole: { $in: REGIONAL_MANAGER_ROLES }, status: 'approved' }),
      HeaderMenu.countDocuments({ creatorRole: { $in: REGIONAL_MANAGER_ROLES }, status: 'denied' }),
    ]);

    return res.json({
      success: true,
      data: items,
      summary: { pending: pendingCount, approved: approvedCount, denied: deniedCount },
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    console.error('getHeaderMenuRequests Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load header menu requests.' });
  }
};

const getHeaderMenuById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id)
      .populate('createdBy', 'name email mobile roles')
      .populate('reviewedBy', 'name email')
      .lean();

    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && menu.createdBy?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this header menu.' });
    }

    return res.json({ success: true, data: menu });
  } catch (err) {
    console.error('getHeaderMenuById Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load header menu details.' });
  }
};

const createHeaderMenu = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);
    const title = String(req.body.title || '').trim();
    const scope = String(req.body.scope || '').trim();
    const state = scope === 'global' ? '' : String(req.body.state || '').trim();
    const district = scope === 'district' ? String(req.body.district || '').trim() : '';
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;
    const items = sanitizeMenuItems(req.body.draftItems || req.body.items || []);

    if (!title) {
      return res.status(400).json({ success: false, message: 'Header menu title is required.' });
    }

    const scopeError = validateScopeForRole({ activeRole, user: req.user, scope, state, district });
    if (scopeError) {
      return res.status(403).json({ success: false, message: scopeError });
    }

    const autoApprove = isGlobalManager(activeRole);
    const now = new Date();

    const menu = await HeaderMenu.create({
      title,
      scope,
      state,
      district,
      isActive,
      status: autoApprove ? 'approved' : 'pending',
      reviewNote: '',
      reviewedBy: autoApprove ? req.user._id : null,
      reviewedAt: autoApprove ? now : null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
      creatorRole: activeRole,
      draftItems: items,
      publishedItems: autoApprove ? items : [],
      publishedAt: autoApprove ? now : null,
    });

    if (!autoApprove) {
      await notifyApprovers({ actorId: req.user._id, menu, isUpdate: false });
    }

    return res.status(201).json({
      success: true,
      message: autoApprove
        ? 'Header menu created and published.'
        : 'Header menu created and submitted for approval.',
      data: menu,
    });
  } catch (err) {
    console.error('createHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create header menu.' });
  }
};

const updateHeaderMenu = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id);
    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && menu.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only edit your own header menus.' });
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : menu.title;
    const scope = req.body.scope !== undefined ? String(req.body.scope).trim() : menu.scope;
    const state = scope === 'global' ? '' : String(req.body.state ?? menu.state).trim();
    const district = scope === 'district' ? String(req.body.district ?? menu.district).trim() : '';
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : menu.isActive;
    const items =
      req.body.draftItems !== undefined || req.body.items !== undefined
        ? sanitizeMenuItems(req.body.draftItems || req.body.items || [])
        : menu.draftItems;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Header menu title is required.' });
    }

    const scopeError = validateScopeForRole({ activeRole, user: req.user, scope, state, district });
    if (scopeError) {
      return res.status(403).json({ success: false, message: scopeError });
    }

    const autoApprove = isGlobalManager(activeRole);
    const now = new Date();

    menu.title = title;
    menu.scope = scope;
    menu.state = state;
    menu.district = district;
    menu.isActive = isActive;
    menu.draftItems = items;
    menu.updatedBy = req.user._id;

    if (autoApprove) {
      menu.status = 'approved';
      menu.publishedItems = items;
      menu.publishedAt = now;
      menu.reviewedBy = req.user._id;
      menu.reviewedAt = now;
    } else {
      menu.status = 'pending';
      menu.reviewNote = '';
      menu.reviewedBy = null;
      menu.reviewedAt = null;
    }

    await menu.save();

    if (!autoApprove) {
      await notifyApprovers({ actorId: req.user._id, menu, isUpdate: true });
    }

    return res.json({
      success: true,
      message: autoApprove
        ? 'Header menu updated and published.'
        : 'Header menu changes saved and submitted for approval.',
      data: menu,
    });
  } catch (err) {
    console.error('updateHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update header menu.' });
  }
};

const approveHeaderMenu = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id);
    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    const now = new Date();
    menu.status = 'approved';
    menu.publishedItems = menu.draftItems || [];
    menu.publishedAt = now;
    menu.isActive = true;
    menu.reviewedBy = req.user._id;
    menu.reviewedAt = now;
    menu.reviewNote = String(req.body?.note || '').trim();

    await menu.save();

    await sendNotification({
      recipients: [menu.createdBy],
      actorId: req.user._id,
      type: 'header_menu_approved',
      title: 'Header Menu Approved',
      message: `Your header menu "${menu.title}" has been approved and is now live.${
        menu.reviewNote ? ` Note: ${menu.reviewNote}` : ''
      }`,
      entityType: 'HeaderMenu',
      entityId: menu._id,
      actionUrl: '#dashboard/header_menus',
      excludeActor: true,
    });

    return res.json({ success: true, message: 'Header menu approved and activated.', data: menu });
  } catch (err) {
    console.error('approveHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to approve header menu.' });
  }
};

const denyHeaderMenu = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id);
    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    menu.status = 'denied';
    menu.reviewedBy = req.user._id;
    menu.reviewedAt = new Date();
    menu.reviewNote = String(req.body?.note || '').trim();

    await menu.save();

    await sendNotification({
      recipients: [menu.createdBy],
      actorId: req.user._id,
      type: 'header_menu_denied',
      title: 'Header Menu Request Denied',
      message: `Your header menu "${menu.title}" was denied.${
        menu.reviewNote ? ` Reason: ${menu.reviewNote}` : ''
      }`,
      entityType: 'HeaderMenu',
      entityId: menu._id,
      actionUrl: '#dashboard/header_menus',
      excludeActor: true,
    });

    return res.json({ success: true, message: 'Header menu request denied.', data: menu });
  } catch (err) {
    console.error('denyHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to deny header menu.' });
  }
};

const toggleHeaderMenuActive = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id);
    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && menu.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only toggle your own header menus.' });
    }

    menu.isActive = !menu.isActive;
    menu.updatedBy = req.user._id;
    await menu.save();

    return res.json({
      success: true,
      message: `Header menu ${menu.isActive ? 'activated' : 'deactivated'}.`,
      data: menu,
    });
  } catch (err) {
    console.error('toggleHeaderMenuActive Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to toggle header menu status.' });
  }
};

const deleteHeaderMenu = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid header menu ID.' });
    }

    const menu = await HeaderMenu.findById(id);
    if (!menu) {
      return res.status(404).json({ success: false, message: 'Header menu not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && menu.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only delete your own header menus.' });
    }

    await menu.deleteOne();

    return res.json({ success: true, message: 'Header menu deleted successfully.' });
  } catch (err) {
    console.error('deleteHeaderMenu Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete header menu.' });
  }
};

module.exports = {
  getStorefrontHeaderMenu,
  getMyJurisdictions,
  getHeaderMenus,
  getHeaderMenuRequests,
  getHeaderMenuById,
  createHeaderMenu,
  updateHeaderMenu,
  approveHeaderMenu,
  denyHeaderMenu,
  toggleHeaderMenuActive,
  deleteHeaderMenu,
};
