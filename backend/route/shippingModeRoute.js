const express = require('express');
const router = express.Router();
const shippingModeController = require('../controller/shippingModeController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const SHIPPING_READ_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];

router.use(protect);

router.get('/', restrictTo(...SHIPPING_READ_ROLES), shippingModeController.getShippingModes);
router.get('/:id', restrictTo(...SHIPPING_READ_ROLES), shippingModeController.getShippingModeById);
router.post('/', restrictTo('super_admin', 'admin'), shippingModeController.createShippingMode);
router.put('/:id', restrictTo('super_admin', 'admin'), shippingModeController.updateShippingMode);
router.delete('/:id', restrictTo('super_admin', 'admin'), shippingModeController.deleteShippingMode);

module.exports = router;
