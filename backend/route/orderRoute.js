const express = require('express');
const router = express.Router();
const orderController = require('../controller/orderController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/checkout-preview', orderController.checkoutPreview);
router.post('/', orderController.createOrder);
router.post('/:id/verify-payment', orderController.verifyOrderPayment);
router.post('/:id/repay', orderController.repayOrder);
router.post('/:id/cancel', orderController.cancelMyOrder);
router.get('/my', orderController.getMyOrders);
router.get('/', orderController.getOrders);
router.get('/:id', orderController.getOrderById);
router.patch('/:id/status', orderController.updateOrderStatus);

module.exports = router;
