const express = require('express');
const router = express.Router();
const shippingModeController = require('../controller/shippingModeController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);
router.use(restrictTo('super_admin', 'admin'));

router.get('/', shippingModeController.getShippingModes);
router.get('/:id', shippingModeController.getShippingModeById);
router.post('/', shippingModeController.createShippingMode);
router.put('/:id', shippingModeController.updateShippingMode);
router.delete('/:id', shippingModeController.deleteShippingMode);

module.exports = router;
