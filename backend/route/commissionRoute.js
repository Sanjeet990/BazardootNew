const express = require('express');
const router = express.Router();
const commissionController = require('../controller/commissionController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Finance area: visible and manageable by Super Admin & Admin only.
router.use(protect);
router.use(restrictTo('super_admin', 'admin'));

router.get('/', commissionController.getCommissions);
router.get('/:id', commissionController.getCommissionById);
router.post('/', commissionController.createCommission);
router.put('/:id', commissionController.updateCommission);
router.delete('/:id', commissionController.deleteCommission);

module.exports = router;
