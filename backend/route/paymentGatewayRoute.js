const express = require('express');
const router = express.Router();
const paymentGatewayController = require('../controller/paymentGatewayController');
const { protect, optionalValidateToken, restrictTo } = require('../middleware/authMiddleware');

// Public / Customer endpoint for active checkout payment methods & logos
router.get('/active', optionalValidateToken, paymentGatewayController.getActiveGateways);
router.get('/:id/logo', paymentGatewayController.getGatewayLogo);

// Admin / Super Admin configuration
router.use(protect);
router.use(restrictTo('super_admin', 'admin'));

router.get('/', paymentGatewayController.getAllGateways);
router.put('/:id', paymentGatewayController.updateGatewayConfig);

module.exports = router;
