const express = require('express');
const router = express.Router();
const { getRegionalHubs, getRegionalHubById } = require('../controller/hubController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

const HUB_ACCESS_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'franchise'];

router.get('/', restrictTo(...HUB_ACCESS_ROLES), getRegionalHubs);
router.get('/:id', restrictTo(...HUB_ACCESS_ROLES), getRegionalHubById);

module.exports = router;
