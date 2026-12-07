const express = require('express');
const router = express.Router();
const { getStates, getStateById } = require('../controller/stateController');
const { protect } = require('../middleware/authMiddleware');

// Accessible to all authenticated users for jurisdiction and regional selections
router.use(protect);

router.get('/', getStates);
router.get('/:identifier', getStateById);

module.exports = router;
