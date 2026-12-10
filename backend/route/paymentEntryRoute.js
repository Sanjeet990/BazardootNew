const express = require('express');
const router = express.Router();
const paymentEntryController = require('../controller/paymentEntryController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect, restrictTo('super_admin', 'admin'));

router.get('/', paymentEntryController.getPaymentEntries);
router.patch('/:id/mark-paid', paymentEntryController.markEntryPaid);
router.delete('/:id', paymentEntryController.deletePaymentEntry);

module.exports = router;
