const express = require('express');
const router = express.Router();
const returnController = require('../controller/returnController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', returnController.createReturnRequest);
router.get('/my', returnController.getMyReturns);
router.get('/', returnController.getReturns);
router.get('/:id', returnController.getReturnById);
router.patch('/:id/status', returnController.updateReturnStatus);

module.exports = router;
