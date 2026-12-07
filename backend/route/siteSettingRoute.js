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

module.exports = router;
