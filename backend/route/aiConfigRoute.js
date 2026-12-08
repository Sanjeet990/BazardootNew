const express = require('express');
const router = express.Router();
const aiConfigController = require('../controller/aiConfigController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const ADMIN_ROLES = ['super_admin', 'admin'];

router.get('/', protect, restrictTo(...ADMIN_ROLES), aiConfigController.getAIConfig);

router.put('/image', protect, restrictTo(...ADMIN_ROLES), aiConfigController.updateImageAIConfig);
router.put('/text', protect, restrictTo(...ADMIN_ROLES), aiConfigController.updateTextAIConfig);

router.post('/test/image', protect, restrictTo(...ADMIN_ROLES), aiConfigController.testImageAIConfig);
router.post('/test/text', protect, restrictTo(...ADMIN_ROLES), aiConfigController.testTextAIConfig);

module.exports = router;
