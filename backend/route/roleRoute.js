const express = require('express');
const router = express.Router();
const {
  getRoles,
  createRole,
  updateRole,
  updateRoleDocuments,
  deleteRole,
} = require('../controller/roleController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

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

module.exports = router;
