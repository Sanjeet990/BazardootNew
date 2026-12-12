const express = require('express');
const router = express.Router();
const productController = require('../controller/productController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const PRODUCT_MANAGER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];
const APPROVER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'];
// Support agents may browse/search the catalog read-only.
const PRODUCT_READ_ROLES = [...PRODUCT_MANAGER_ROLES, 'customer_support_agent'];

// Public Storefront endpoints (approved & active products only)
router.get('/storefront/categories', productController.getStorefrontCategories);
router.get('/storefront/seller/:sellerId', productController.getStorefrontSellerById);
router.get('/storefront', productController.getStorefrontProducts);
router.get('/storefront/:id/recommendations', productController.getStorefrontRecommendations);
router.get('/storefront/:id', productController.getStorefrontProductById);

// Protected Management endpoints
router.use(protect);

// Read-only catalog access (agents included)
router.get('/sellers', restrictTo(...PRODUCT_READ_ROLES), productController.getProductSellers);
router.get('/', restrictTo(...PRODUCT_READ_ROLES), productController.getProducts);
router.get('/:id', restrictTo(...PRODUCT_READ_ROLES), productController.getProductById);

// Mutations stay restricted to product managers (agents have no write access)
router.post('/', restrictTo(...PRODUCT_MANAGER_ROLES), productController.createProduct);
router.put('/:id', restrictTo(...PRODUCT_MANAGER_ROLES), productController.updateProduct);
router.patch('/:id/approval', restrictTo(...APPROVER_ROLES), productController.toggleProductApproval);
router.post('/:id/appeal', restrictTo('seller'), productController.appealProductApproval);
router.patch('/:id/status', restrictTo(...PRODUCT_MANAGER_ROLES), productController.toggleProductStatus);
router.delete('/:id', restrictTo(...PRODUCT_MANAGER_ROLES), productController.deleteProduct);

module.exports = router;
