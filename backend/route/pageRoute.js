const express = require('express');
const router = express.Router();
const pageController = require('../controller/pageController');
const { protect, restrictTo, optionalValidateToken } = require('../middleware/authMiddleware');

// Public route: published pages on the storefront (must precede /:id)
router.get('/public/:slug', optionalValidateToken, pageController.getPublishedPageBySlug);

// Protected routes (Super Admin & Admin only)
router.use(protect);
router.use(restrictTo('super_admin', 'admin'));

router.get('/', pageController.getPages);
router.post('/', pageController.createPage);
router.get('/:id', pageController.getPageById);
router.put('/:id', pageController.updatePage);
router.put('/:id/publish', pageController.publishPage);
router.put('/:id/unpublish', pageController.unpublishPage);
router.delete('/:id', pageController.deletePage);

module.exports = router;
