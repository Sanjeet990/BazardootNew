const express = require('express');
const router = express.Router();
const reviewController = require('../controller/reviewController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const REVIEW_MODERATOR_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
const REPLY_ALLOWED_ROLES = ['super_admin', 'admin', 'customer_support_manager', 'seller'];
const PRODUCT_COMMENT_VIEW_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];
const FLAG_ADMIN_ROLES = ['super_admin', 'admin'];

// Public storefront reviews for a product
router.get('/product/:productId', reviewController.getProductReviews);

// Authenticated customer review submission
router.post('/product/:productId', protect, reviewController.createProductReview);

// All routes below require authentication
router.use(protect);

// Product Comments tab (Dashboard -> Products -> Comments)
router.get(
  '/product/:productId/manage',
  restrictTo(...PRODUCT_COMMENT_VIEW_ROLES),
  reviewController.getProductCommentsForManage
);

// Replies (Admin / Super Admin / Support Manager / Seller)
router.post('/:id/replies', restrictTo(...REPLY_ALLOWED_ROLES), reviewController.addReplyToReview);
router.delete('/:id/replies/:replyId', restrictTo(...REPLY_ALLOWED_ROLES), reviewController.deleteReply);

// Seller flagging to Admin
router.patch('/:id/flag', restrictTo('seller'), reviewController.flagReviewBySeller);

// Admin / Super Admin flag dismissal
router.patch('/:id/unflag', restrictTo(...FLAG_ADMIN_ROLES), reviewController.resolveReviewFlag);

// Admin / Super Admin AI comment generation
router.post('/product/:productId/generate-ai', restrictTo(...FLAG_ADMIN_ROLES), reviewController.generateAiProductComments);

// Admin / Super Admin / Customer Support Manager moderation
router.use(restrictTo(...REVIEW_MODERATOR_ROLES));

router.get('/', reviewController.getAllReviews);
router.patch('/:id/approval', reviewController.toggleReviewApproval);
router.patch('/:id/replies/:replyId/approval', reviewController.toggleReplyApproval);
router.put('/:id', reviewController.updateReview);
router.delete('/:id', reviewController.deleteReview);

module.exports = router;
