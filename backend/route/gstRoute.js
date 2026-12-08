const express = require('express');
const router = express.Router();
const gstController = require('../controller/gstController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Finance / tax configuration: Super Admin & Admin only.
router.use(protect);
router.use(restrictTo('super_admin', 'admin'));

router.get('/select', gstController.getGstSlabOptions);
router.get('/', gstController.getGstSlabs);
router.get('/:id', gstController.getGstSlabById);
router.post('/', gstController.createGstSlab);
router.put('/:id', gstController.updateGstSlab);
router.delete('/:id', gstController.deleteGstSlab);

module.exports = router;
