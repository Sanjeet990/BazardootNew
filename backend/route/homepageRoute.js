const express = require('express');
const router = express.Router();
const { protect, restrictTo, optionalValidateToken } = require('../middleware/authMiddleware');
const {
  getStorefrontHomepage,
  getMyJurisdictions,
  searchHomepageSellers,
  getHomepages,
  getHomepageRequests,
  getHomepageById,
  createHomepage,
  updateHomepage,
  approveHomepage,
  denyHomepage,
  toggleHomepageActive,
  deleteHomepage,
} = require('../controller/homepageController');

const ALL_HOMEPAGE_MANAGERS = ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm'];
const GLOBAL_HOMEPAGE_APPROVERS = ['super_admin', 'admin', 'customer_support_manager'];

// Public storefront endpoint (supports optional auth for previewId)
router.get('/storefront', optionalValidateToken, getStorefrontHomepage);

// Protected management endpoints
router.get('/my-jurisdictions', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), getMyJurisdictions);
router.get('/sellers/search', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), searchHomepageSellers);
router.get('/requests', protect, restrictTo(...GLOBAL_HOMEPAGE_APPROVERS), getHomepageRequests);
router.get('/', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), getHomepages);
router.get('/:id', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), getHomepageById);
router.post('/', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), createHomepage);
router.put('/:id', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), updateHomepage);
router.patch('/:id/approve', protect, restrictTo(...GLOBAL_HOMEPAGE_APPROVERS), approveHomepage);
router.patch('/:id/deny', protect, restrictTo(...GLOBAL_HOMEPAGE_APPROVERS), denyHomepage);
router.patch('/:id/toggle-active', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), toggleHomepageActive);
router.delete('/:id', protect, restrictTo(...ALL_HOMEPAGE_MANAGERS), deleteHomepage);

module.exports = router;
