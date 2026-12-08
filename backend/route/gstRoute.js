const express = require('express');
const router = express.Router();
const gstController = require('../controller/gstController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Finance / tax configuration: Super Admin & Admin manage, Product Managers can read.
const GST_READ_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];

router.use(protect);

router.get('/select', restrictTo(...GST_READ_ROLES), gstController.getGstSlabOptions);
router.get('/', restrictTo(...GST_READ_ROLES), gstController.getGstSlabs);
router.get('/:id', restrictTo(...GST_READ_ROLES), gstController.getGstSlabById);
router.post('/', restrictTo('super_admin', 'admin'), gstController.createGstSlab);
router.put('/:id', restrictTo('super_admin', 'admin'), gstController.updateGstSlab);
router.delete('/:id', restrictTo('super_admin', 'admin'), gstController.deleteGstSlab);

module.exports = router;
