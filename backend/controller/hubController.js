const User = require('../models/User');
const mongoose = require('mongoose');
const {
  getRegionalScope,
  buildLocationScopeFragment,
  locationInScope,
} = require('../utils/regionalScope');

/**
 * 1. Get paginated list of Regional Hubs (Franchise users & their geofence service areas)
 * GET /api/hubs?search=&status=&page=1&limit=15
 *
 * Scoping: super_admin/admin see all hubs; SPM sees hubs whose office
 * address is in their assigned state(s); DPM sees hubs in their assigned
 * district(s); a franchise sees only its own hub.
 */
async function getRegionalHubs(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 15);
    const search = req.query.search ? req.query.search.trim() : '';
    const statusFilter = req.query.status || 'all';

    const scope = getRegionalScope(req);
    const conditions = [{ roles: 'franchise' }];

    if (scope.isRegionalManager) {
      conditions.push(buildLocationScopeFragment(scope, 'franchiseOfficeAddress'));
    } else if (scope.role === 'franchise') {
      conditions.push({ _id: req.user._id });
    }
    // super_admin/admin (global): no extra restriction, as before.

    if (search) {
      const regex = new RegExp(search, 'i');
      conditions.push({
        $or: [
          { name: regex },
          { email: regex },
          { mobile: regex },
          { 'franchiseServiceArea.name': regex },
          { 'franchiseServiceArea.searchLocation': regex },
          { 'franchiseOfficeAddress.businessName': regex },
        ],
      });
    }

    if (statusFilter === 'geofenced') {
      conditions.push({ 'franchiseServiceArea.geometry.coordinates.0.3': { $exists: true } });
    } else if (statusFilter === 'pending') {
      conditions.push({ 'franchiseServiceArea.geometry.coordinates.0.3': { $exists: false } });
    } else if (statusFilter === 'active') {
      conditions.push({ isActive: true });
    } else if (statusFilter === 'banned') {
      conditions.push({ isActive: false });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const total = await User.countDocuments(query);
    const hubs = await User.find(query)
      .select('name email mobile isActive roles franchiseServiceArea franchiseOfficeAddress createdAt updatedAt')
      .sort({ 'franchiseServiceArea.updatedAt': -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.status(200).json({
      status: 'success',
      data: {
        hubs,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error('[Get Regional Hubs Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch regional hubs',
    });
  }
}

/**
 * 2. Get Single Regional Hub Details & Associated Franchise
 * GET /api/hubs/:id
 */
async function getRegionalHubById(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid regional hub ID',
      });
    }

    const hub = await User.findOne({ _id: id, roles: 'franchise' }).select(
      'name email mobile isActive isVerified roles assignedRoles franchiseServiceArea franchiseOfficeAddress createdAt updatedAt lastLoginAt'
    );

    if (!hub) {
      return res.status(404).json({
        status: 'fail',
        message: 'Regional hub / franchise not found',
      });
    }

    // Zero-trust RBAC scope check (by effective role, like other controllers):
    // global managers see any hub; SPM/DPM only hubs inside their region;
    // a franchise only its own hub.
    const scope = getRegionalScope(req);
    let allowed = false;
    if (scope.isGlobalManager || scope.role === 'super_admin' || scope.role === 'admin') {
      allowed = true;
    } else if (scope.isRegionalManager) {
      allowed = locationInScope(
        scope,
        hub.franchiseOfficeAddress?.state,
        hub.franchiseOfficeAddress?.district
      );
    } else if (scope.role === 'franchise') {
      allowed = String(hub._id) === String(req.user._id);
    }

    if (!allowed) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: this regional hub is outside your assigned area.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { hub },
    });
  } catch (error) {
    console.error('[Get Regional Hub By ID Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch regional hub details',
    });
  }
}

module.exports = {
  getRegionalHubs,
  getRegionalHubById,
};
