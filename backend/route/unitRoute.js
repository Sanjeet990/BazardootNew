const express = require('express');
const router = express.Router();
const unitController = require('../controller/unitController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const UNIT_READ_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];

router.use(protect);

router.get('/', restrictTo(...UNIT_READ_ROLES), unitController.getUnits);
router.get('/:id', restrictTo(...UNIT_READ_ROLES), unitController.getUnitById);
router.post('/', restrictTo('super_admin', 'admin'), unitController.createUnit);
router.put('/:id', restrictTo('super_admin', 'admin'), unitController.updateUnit);
router.delete('/:id', restrictTo('super_admin', 'admin'), unitController.deleteUnit);

module.exports = router;
