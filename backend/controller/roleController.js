const Role = require('../models/Role');
const User = require('../models/User');

/**
 * 1. Get roles with user count and server-side search
 * GET /api/roles?search=&page=&limit=
 */
async function getRoles(req, res) {
  try {
    const { search = '', page = 1, limit = 15 } = req.query;
    const query = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: regex },
        { displayName: regex },
        { department: regex },
        { description: regex },
      ];
    }

    const total = await Role.countDocuments(query);
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 15);
    const skip = (pageNum - 1) * limitNum;

    const roles = await Role.find(query)
      .select('-faqs -videos')
      .sort({ level: -1 })
      .skip(skip)
      .limit(limitNum);

    // Aggregate user counts for each role
    const roleCounts = await User.aggregate([
      { $unwind: '$roles' },
      { $group: { _id: '$roles', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    roleCounts.forEach((rc) => {
      countMap[rc._id] = rc.count;
    });

    const enrichedRoles = roles.map((role) => ({
      ...role.toObject(),
      userCount: countMap[role.name] || 0,
      requiredDocuments: role.requiredDocuments || [],
    }));

    return res.status(200).json({
      status: 'success',
      data: {
        roles: enrichedRoles,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[Get Roles Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch roles',
    });
  }
}

/**
 * 2. Create Role
 * POST /api/roles
 */
async function createRole(req, res) {
  try {
    const { name, displayName, description, level, department, scope, permissions = [] } = req.body;

    if (!name || !displayName) {
      return res.status(400).json({
        status: 'fail',
        message: 'Role name and display name are required',
      });
    }

    const cleanName = name.toLowerCase().trim().replace(/\s+/g, '_');
    const existing = await Role.findOne({ name: cleanName });
    if (existing) {
      return res.status(400).json({
        status: 'fail',
        message: 'A role with this name already exists',
      });
    }

    const role = await Role.create({
      name: cleanName,
      displayName: displayName.trim(),
      description: description ? description.trim() : '',
      level: level ? parseInt(level, 10) : 10,
      department: department || 'customer',
      scope: scope || 'customer',
      permissions,
      isActive: true,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Role created successfully',
      data: { role },
    });
  } catch (error) {
    console.error('[Create Role Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create role',
    });
  }
}

/**
 * 3. Update Role
 * PUT /api/roles/:id
 */
async function updateRole(req, res) {
  try {
    const { id } = req.params;
    const { displayName, description, level, department, scope, permissions, isActive } = req.body;

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({
        status: 'fail',
        message: 'Role not found',
      });
    }

    // Protect core roles from name changes
    if (displayName) role.displayName = displayName.trim();
    if (description !== undefined) role.description = description.trim();
    if (level !== undefined) role.level = parseInt(level, 10);
    if (department) role.department = department;
    if (scope) role.scope = scope;
    if (permissions && Array.isArray(permissions)) role.permissions = permissions;
    if (Array.isArray(req.body.requiredDocuments)) role.requiredDocuments = req.body.requiredDocuments;
    if (typeof isActive === 'boolean') role.isActive = isActive;

    await role.save();

    return res.status(200).json({
      status: 'success',
      message: 'Role updated successfully',
      data: { role },
    });
  } catch (error) {
    console.error('[Update Role Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update role',
    });
  }
}

/**
 * 4. Update Role Document Settings
 * PUT /api/roles/:id/documents
 */
async function updateRoleDocuments(req, res) {
  try {
    const { id } = req.params;
    const { requiredDocuments = [] } = req.body;

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({
        status: 'fail',
        message: 'Role not found',
      });
    }

    const normalizedDocs = (Array.isArray(requiredDocuments) ? requiredDocuments : [])
      .map((item) => {
        if (typeof item === 'string') {
          return { code: item.trim(), isMandatory: true };
        }
        if (item && typeof item === 'object' && item.code) {
          return {
            code: String(item.code).trim(),
            isMandatory: item.isMandatory !== false,
          };
        }
        return null;
      })
      .filter(Boolean);

    role.requiredDocuments = normalizedDocs;
    await role.save();

    return res.status(200).json({
      status: 'success',
      message: `Document settings for '${role.displayName}' updated successfully`,
      data: {
        roleId: role._id,
        roleName: role.name,
        requiredDocuments: role.requiredDocuments,
      },
    });
  } catch (error) {
    console.error('[Update Role Documents Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update role documents',
    });
  }
}

/**
 * 5. Delete Role
 * DELETE /api/roles/:id
 */
async function deleteRole(req, res) {
  try {
    const { id } = req.params;

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({
        status: 'fail',
        message: 'Role not found',
      });
    }

    // Protect immutable system core roles
    const protectedRoles = ['super_admin', 'customer', 'admin'];
    if (protectedRoles.includes(role.name)) {
      return res.status(400).json({
        status: 'fail',
        message: `System core role '${role.name}' cannot be deleted`,
      });
    }

    // Check if users currently have this role
    const usersWithRole = await User.countDocuments({ roles: role.name });
    if (usersWithRole > 0) {
      return res.status(400).json({
        status: 'fail',
        message: `Cannot delete role '${role.displayName}'. It is currently assigned to ${usersWithRole} user(s).`,
      });
    }

    await Role.deleteOne({ _id: id });

    return res.status(200).json({
      status: 'success',
      message: 'Role deleted successfully',
      data: { id },
    });
  } catch (error) {
    console.error('[Delete Role Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete role',
    });
  }
}

module.exports = {
  getRoles,
  createRole,
  updateRole,
  updateRoleDocuments,
  deleteRole,
};
