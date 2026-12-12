const express = require('express');
const router = express.Router();
const paymentEntryController = require('../controller/paymentEntryController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

// Admin / Super Admin / Technical Support Manager share the To Pay queue.
// Technical Support Managers are additionally limited to partner payouts inside
// the controller.
router.get(
  '/',
  restrictTo('super_admin', 'admin', 'customer_support_manager'),
  paymentEntryController.getPaymentEntries
);
router.patch(
  '/:id/mark-paid',
  restrictTo('super_admin', 'admin', 'customer_support_manager'),
  paymentEntryController.markEntryPaid
);
router.delete('/:id', restrictTo('super_admin', 'admin'), paymentEntryController.deletePaymentEntry);

module.exports = router;
