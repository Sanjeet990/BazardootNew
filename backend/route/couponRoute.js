const express = require('express');
const router = express.Router();
const couponController = require('../controller/couponController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Coupons are visible/creatable by admins, support/sales managers and sellers.
const COUPON_MANAGER_ROLES = ['super_admin', 'admin', 'sales_manager', 'customer_support_manager', 'seller'];

router.use(protect);
router.use(restrictTo(...COUPON_MANAGER_ROLES));

router.get('/', couponController.getCoupons);
router.get('/seller/:sellerId', couponController.getSellerCoupons);
router.get('/:id', couponController.getCouponById);
router.post('/', couponController.createCoupon);
router.put('/:id', couponController.updateCoupon);
router.delete('/:id', couponController.deleteCoupon);

module.exports = router;
