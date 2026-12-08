const express = require('express');
const router = express.Router();
const { protect, restrictTo, optionalValidateToken } = require('../middleware/authMiddleware');
const {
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
} = require('../controller/headerMenuController');

const ALL_HEADER_MANAGERS = ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm'];
const GLOBAL_HEADER_APPROVERS = ['super_admin', 'admin', 'customer_support_manager'];

// Public storefront endpoint (supports optional auth for previewId)
router.get('/storefront', optionalValidateToken, getStorefrontHeaderMenu);

// Protected management endpoints
router.get('/my-jurisdictions', protect, restrictTo(...ALL_HEADER_MANAGERS), getMyJurisdictions);
router.get('/requests', protect, restrictTo(...GLOBAL_HEADER_APPROVERS), getHeaderMenuRequests);
router.get('/', protect, restrictTo(...ALL_HEADER_MANAGERS), getHeaderMenus);
router.get('/:id', protect, restrictTo(...ALL_HEADER_MANAGERS), getHeaderMenuById);
router.post('/', protect, restrictTo(...ALL_HEADER_MANAGERS), createHeaderMenu);
router.put('/:id', protect, restrictTo(...ALL_HEADER_MANAGERS), updateHeaderMenu);
router.patch('/:id/approve', protect, restrictTo(...GLOBAL_HEADER_APPROVERS), approveHeaderMenu);
router.patch('/:id/deny', protect, restrictTo(...GLOBAL_HEADER_APPROVERS), denyHeaderMenu);
router.patch('/:id/toggle-active', protect, restrictTo(...ALL_HEADER_MANAGERS), toggleHeaderMenuActive);
router.delete('/:id', protect, restrictTo(...ALL_HEADER_MANAGERS), deleteHeaderMenu);

module.exports = router;
