const express = require('express');
const router = express.Router();
const mediaController = require('../controller/mediaController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadMediaFilesMiddleware } = require('../middleware/uploadMiddleware');

/**
 * Roles that can see and manage EVERY image in the gallery (any uploader).
 * Keep in sync with `MEDIA_MANAGER_ROLES` in mediaController.js and the UI.
 */
const MEDIA_MANAGER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

/**
 * Every operational (dashboard) role can use the gallery, but they only see
 * and manage the images they uploaded themselves. The `customer` active role
 * is intentionally excluded (customer portal has no dashboard access).
 */
const MEDIA_GALLERY_ROLES = [
  ...MEDIA_MANAGER_ROLES,
  'spm',
  'dpm',
  'franchise',
  'seller',
  'sales_manager',
  'sales_executive',
  'billing_manager',
  'billing_executive',
  'customer_support_agent',
  'warehouse_manager',
  'delivery_partner',
];

/**
 * <img src> / anchor downloads cannot send an Authorization header, so allow
 * a token query parameter as an alternative to the HttpOnly auth cookie.
 */
function allowQueryToken(req, res, next) {
  if (req.query.token && !req.headers.authorization) {
    req.headers.authorization = `Bearer ${req.query.token}`;
  }
  next();
}

/**
 * Image URLs cannot carry the X-Active-Role header either, so allow the active
 * role to be provided as a query parameter. The role is still verified against
 * the user's assigned roles by the RBAC middleware / controller.
 */
function allowQueryRole(req, res, next) {
  if (req.query.role && !req.headers['x-active-role']) {
    req.headers['x-active-role'] = String(req.query.role);
  }
  next();
}

// Gallery listing (paginated + server side search, scoped by uploader)
router.get('/', protect, restrictTo(...MEDIA_GALLERY_ROLES), mediaController.getMediaAssets);

// Multi / single image upload (field name: files)
router.post(
  '/',
  protect,
  restrictTo(...MEDIA_GALLERY_ROLES),
  uploadMediaFilesMiddleware,
  mediaController.uploadMediaAssets
);

// Binary routes (cookie or ?token= authenticated, ?role= for active role parity)
router.get(
  '/:id/file',
  allowQueryToken,
  allowQueryRole,
  protect,
  mediaController.viewMediaFile
);
router.get(
  '/:id/download',
  allowQueryToken,
  allowQueryRole,
  protect,
  mediaController.downloadMediaAsset
);

// Metadata + AI enhancement
router.get('/:id', protect, restrictTo(...MEDIA_GALLERY_ROLES), mediaController.getMediaAsset);
router.patch('/:id', protect, restrictTo(...MEDIA_GALLERY_ROLES), mediaController.updateMediaAsset);
router.delete('/:id', protect, restrictTo(...MEDIA_GALLERY_ROLES), mediaController.deleteMediaAsset);
router.post(
  '/:id/enhance',
  protect,
  restrictTo(...MEDIA_GALLERY_ROLES),
  mediaController.enhanceMediaAsset
);

module.exports = router;
