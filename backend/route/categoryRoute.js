const express = require('express');
const router = express.Router();
const categoryController = require('../controller/categoryController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const CATEGORY_READ_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];

router.use(protect);

router.get('/', restrictTo(...CATEGORY_READ_ROLES), categoryController.getCategories);
router.get('/:id', restrictTo(...CATEGORY_READ_ROLES), categoryController.getCategoryById);
router.post('/', restrictTo('super_admin', 'admin'), categoryController.createCategory);
router.put('/:id', restrictTo('super_admin', 'admin'), categoryController.updateCategory);
router.delete('/:id', restrictTo('super_admin', 'admin'), categoryController.deleteCategory);

module.exports = router;
