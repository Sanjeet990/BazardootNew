const express = require('express');
const router = express.Router();
const paymentRecordController = require('../controller/paymentRecordController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect, restrictTo('super_admin', 'admin'));

// Static segment must be declared before the `/:id` routes.
router.get('/export', paymentRecordController.exportPaymentRecords);

router.get('/', paymentRecordController.getPaymentRecords);
router.post('/', paymentRecordController.createPaymentRecord);
router.get('/:id', paymentRecordController.getPaymentRecordById);
router.put('/:id', paymentRecordController.updatePaymentRecord);
router.delete('/:id', paymentRecordController.deletePaymentRecord);

module.exports = router;
