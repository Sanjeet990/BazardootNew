const express = require('express');
const router = express.Router();
const couponController = require('../controller/couponController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Coupons are visible/creatable by admins, support/sales managers and sellers.
const COUPON_MANAGER_ROLES = ['super_admin', 'admin', 'sales_manager', 'customer_support_manager', 'seller'];
const COUPON_PRODUCT_READ_ROLES = [...COUPON_MANAGER_ROLES, 'spm', 'dpm'];

router.use(protect);

router.get('/seller/:sellerId', restrictTo(...COUPON_PRODUCT_READ_ROLES), couponController.getSellerCoupons);
router.get('/lookup/sellers', restrictTo(...COUPON_MANAGER_ROLES), couponController.lookupCouponSellers);
router.get('/lookup/users', restrictTo(...COUPON_MANAGER_ROLES), couponController.lookupCouponUsers);
router.get('/lookup/products', restrictTo(...COUPON_MANAGER_ROLES), couponController.lookupCouponProducts);
router.get('/lookup/categories', restrictTo(...COUPON_MANAGER_ROLES), couponController.lookupCouponCategories);
router.get('/', restrictTo(...COUPON_MANAGER_ROLES), couponController.getCoupons);
router.get('/:id', restrictTo(...COUPON_MANAGER_ROLES), couponController.getCouponById);
router.post('/', restrictTo(...COUPON_MANAGER_ROLES), couponController.createCoupon);
router.put('/:id', restrictTo(...COUPON_MANAGER_ROLES), couponController.updateCoupon);
router.delete('/:id', restrictTo(...COUPON_MANAGER_ROLES), couponController.deleteCoupon);

module.exports = router;
