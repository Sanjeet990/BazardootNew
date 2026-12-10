const express = require('express');
const router = express.Router();
const siteSettingController = require('../controller/siteSettingController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Public route to view contact details & about us
router.get('/', siteSettingController.getSiteSettings);

// Protected routes (Super Admin & Admin only)
router.put(
  '/contact',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateContactDetails
);

router.put(
  '/about',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateAboutUs
);

router.put(
  '/privacy-policy',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updatePrivacyPolicy
);

router.put(
  '/return-policy',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateReturnPolicy
);

router.put(
  '/refund-policy',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateRefundPolicy
);

router.put(
  '/footer',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateFooterColumns
);

router.put(
  '/order-rules',
  protect,
  restrictTo('super_admin', 'admin'),
  siteSettingController.updateOrderRules
);

module.exports = router;
