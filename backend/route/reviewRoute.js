const express = require('express');
const router = express.Router();
const reviewController = require('../controller/reviewController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const REVIEW_MODERATOR_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

// Public storefront reviews for a product
router.get('/product/:productId', reviewController.getProductReviews);

// Authenticated customer review submission
router.post('/product/:productId', protect, reviewController.createProductReview);

// Admin / Super Admin / Customer Support Manager moderation
router.use(protect);
router.use(restrictTo(...REVIEW_MODERATOR_ROLES));

router.get('/', reviewController.getAllReviews);
router.patch('/:id/approval', reviewController.toggleReviewApproval);
router.put('/:id', reviewController.updateReview);
router.delete('/:id', reviewController.deleteReview);

module.exports = router;
