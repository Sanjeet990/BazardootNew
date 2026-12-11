const express = require('express');
const router = express.Router();
const productController = require('../controller/productController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const PRODUCT_MANAGER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];
const APPROVER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'];

// Public Storefront endpoints (approved & active products only)
router.get('/storefront/categories', productController.getStorefrontCategories);
router.get('/storefront/seller/:sellerId', productController.getStorefrontSellerById);
router.get('/storefront', productController.getStorefrontProducts);
router.get('/storefront/:id/recommendations', productController.getStorefrontRecommendations);
router.get('/storefront/:id', productController.getStorefrontProductById);

// Protected Management endpoints
router.use(protect);
router.use(restrictTo(...PRODUCT_MANAGER_ROLES));

router.get('/sellers', productController.getProductSellers);
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);
router.post('/', productController.createProduct);
router.put('/:id', productController.updateProduct);
router.patch('/:id/approval', restrictTo(...APPROVER_ROLES), productController.toggleProductApproval);
router.post('/:id/appeal', restrictTo('seller'), productController.appealProductApproval);
router.patch('/:id/status', productController.toggleProductStatus);
router.delete('/:id', productController.deleteProduct);

module.exports = router;
