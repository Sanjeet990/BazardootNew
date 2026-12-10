const express = require('express');
const router = express.Router();
const aiAssistController = require('../controller/aiAssistController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

/**
 * Staff-facing AI writing helpers (product copy, policies, pages, offers…).
 * The `customer` portal is intentionally excluded — administrative AI tools
 * are never exposed to shoppers.
 */
const ASSIST_ROLES = [
  'super_admin',
  'admin',
  'spm',
  'dpm',
  'franchise',
  'seller',
  'sales_manager',
  'sales_executive',
  'billing_manager',
  'billing_executive',
  'customer_support_manager',
  'customer_support_agent',
  'warehouse_manager',
  'delivery_partner',
];

router.use(protect);
router.use(restrictTo(...ASSIST_ROLES));

router.get('/status', aiAssistController.getAiAssistStatus);
router.post('/run', aiAssistController.runAiAssist);

module.exports = router;
