const express = require('express');
const router = express.Router();
const {
  getDocumentTypes,
  createDocumentType,
  updateDocumentType,
  deleteDocumentType,
} = require('../controller/documentTypeController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

// Allow management tiers (Super Admin, Admin, Customer Support)
router.get(
  '/',
  restrictTo('super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'),
  getDocumentTypes
);

// Mutating endpoints strictly Super Admin and Admin
router.post('/', restrictTo('super_admin', 'admin'), createDocumentType);
router.put('/:id', restrictTo('super_admin', 'admin'), updateDocumentType);
router.delete('/:id', restrictTo('super_admin', 'admin'), deleteDocumentType);

module.exports = router;
