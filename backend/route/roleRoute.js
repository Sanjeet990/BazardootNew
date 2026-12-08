const express = require('express');
const router = express.Router();
const {
  getRoles,
  createRole,
  updateRole,
  updateRoleDocuments,
  deleteRole,
} = require('../controller/roleController');
const {
  getRoleFaqs,
  addRoleFaq,
  updateRoleFaq,
  toggleRoleFaqStatus,
  deleteRoleFaq,
  getRoleVideos,
  addRoleVideo,
  updateRoleVideo,
  toggleRoleVideoStatus,
  deleteRoleVideo,
  streamRoleVideo,
  getMySupportFaqs,
  getMySupportVideos,
  streamMySupportVideo,
} = require('../controller/roleContentController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadRoleVideoMiddleware } = require('../middleware/uploadMiddleware');

router.use(protect);

// User-facing Support FAQs & Videos (aggregated by logged-in user's roles, enabled items only)
router.get('/support/faqs', getMySupportFaqs);
router.get('/support/videos', getMySupportVideos);
router.get('/support/videos/:roleId/:videoId/stream', streamMySupportVideo);

const USER_MGMT_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'customer_support_agent',
];

router.get('/', restrictTo(...USER_MGMT_ROLES), getRoles);
router.post('/', restrictTo('super_admin', 'admin'), createRole);
router.put('/:id', restrictTo('super_admin', 'admin'), updateRole);
router.put('/:id/documents', restrictTo('super_admin', 'admin'), updateRoleDocuments);
router.delete('/:id', restrictTo('super_admin', 'admin'), deleteRole);

// Role FAQs Management
router.get('/:id/faqs', restrictTo(...USER_MGMT_ROLES), getRoleFaqs);
router.post('/:id/faqs', restrictTo('super_admin', 'admin'), addRoleFaq);
router.put('/:id/faqs/:faqId', restrictTo('super_admin', 'admin'), updateRoleFaq);
router.patch('/:id/faqs/:faqId/toggle', restrictTo('super_admin', 'admin'), toggleRoleFaqStatus);
router.delete('/:id/faqs/:faqId', restrictTo('super_admin', 'admin'), deleteRoleFaq);

// Role Videos Management (YouTube Link or Direct Upload)
router.get('/:id/videos', restrictTo(...USER_MGMT_ROLES), getRoleVideos);
router.post('/:id/videos', restrictTo('super_admin', 'admin'), uploadRoleVideoMiddleware, addRoleVideo);
router.put('/:id/videos/:videoId', restrictTo('super_admin', 'admin'), uploadRoleVideoMiddleware, updateRoleVideo);
router.patch('/:id/videos/:videoId/toggle', restrictTo('super_admin', 'admin'), toggleRoleVideoStatus);
router.delete('/:id/videos/:videoId', restrictTo('super_admin', 'admin'), deleteRoleVideo);
router.get('/:id/videos/:videoId/stream', restrictTo(...USER_MGMT_ROLES), streamRoleVideo);

module.exports = router;
