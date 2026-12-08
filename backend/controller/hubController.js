const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * 1. Get paginated list of Regional Hubs (Franchise users & their geofence service areas)
 * GET /api/hubs?search=&status=&page=1&limit=15
 */
async function getRegionalHubs(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 15);
    const search = req.query.search ? req.query.search.trim() : '';
    const statusFilter = req.query.status || 'all';

    const query = { roles: 'franchise' };

    // Zero-trust RBAC scope: a user operating in the 'franchise' portal sees only their own hub
    const activeRole = req.headers['x-active-role'];
    const isPrivileged =
      req.user.roles.includes('super_admin') ||
      req.user.roles.includes('admin') ||
      req.user.roles.includes('spm') ||
      req.user.roles.includes('dpm');

    if (activeRole === 'franchise' || (!isPrivileged && req.user.roles.includes('franchise'))) {
      query._id = req.user._id;
    }

    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [
        { name: regex },
        { email: regex },
        { mobile: regex },
        { 'franchiseServiceArea.name': regex },
        { 'franchiseServiceArea.searchLocation': regex },
      ];
    }

    if (statusFilter === 'geofenced') {
      query['franchiseServiceArea.geometry.coordinates.0.3'] = { $exists: true };
    } else if (statusFilter === 'pending') {
      query['franchiseServiceArea.geometry.coordinates.0.3'] = { $exists: false };
    } else if (statusFilter === 'active') {
      query.isActive = true;
    } else if (statusFilter === 'banned') {
      query.isActive = false;
    }

    const total = await User.countDocuments(query);
    const hubs = await User.find(query)
      .select('name email mobile isActive roles franchiseServiceArea createdAt updatedAt')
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

    // Zero-trust RBAC scope check
    const activeRole = req.headers['x-active-role'];
    const isPrivileged =
      req.user.roles.includes('super_admin') ||
      req.user.roles.includes('admin') ||
      req.user.roles.includes('spm') ||
      req.user.roles.includes('dpm');

    if (
      (activeRole === 'franchise' || !isPrivileged) &&
      req.user._id.toString() !== id
    ) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You can only view your own franchise regional hub.',
      });
    }

    const hub = await User.findOne({ _id: id, roles: 'franchise' }).select(
      'name email mobile isActive isVerified roles assignedRoles franchiseServiceArea createdAt updatedAt lastLoginAt'
    );

    if (!hub) {
      return res.status(404).json({
        status: 'fail',
        message: 'Regional hub / franchise not found',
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
