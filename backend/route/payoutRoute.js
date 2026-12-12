const express = require('express');
const router = express.Router();
const payoutController = require('../controller/payoutController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

const PARTNER_AND_ADMINS = [
  'seller',
  'franchise',
  'delivery_partner',
  'super_admin',
  'admin',
  'customer_support_manager',
];

// My Payments (sellers / franchise / delivery partner; admins can read too).
router.get('/my', restrictTo(...PARTNER_AND_ADMINS), payoutController.getMyPayouts);
router.get('/my/:id', restrictTo(...PARTNER_AND_ADMINS), payoutController.getMyPayoutDetail);

// Operations overview (partners are scoped to their own numbers; SPM/DPM are
// scoped to orders of sellers in their state/district — controller-enforced).
const OVERVIEW_ROLES = [...PARTNER_AND_ADMINS, 'spm', 'dpm'];
router.get('/overview', restrictTo(...OVERVIEW_ROLES), payoutController.getOperationsOverview);

// Reports / exports (same regional scoping as the overview).
router.get('/export', restrictTo(...OVERVIEW_ROLES), payoutController.exportPayouts);

// Admin-only actions and compliance trail.
router.get(
  '/audit',
  restrictTo('super_admin', 'admin', 'customer_support_manager'),
  payoutController.getPayoutAuditTrail
);
router.post(
  '/release-order/:orderId',
  restrictTo('super_admin', 'admin', 'customer_support_manager'),
  payoutController.releaseOrderPayoutEarly
);
router.post('/run-eligibility', restrictTo('super_admin', 'admin'), payoutController.runEligibilityNow);

module.exports = router;
