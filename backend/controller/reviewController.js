const mongoose = require('mongoose');
const ProductReview = require('../models/ProductReview');
const Product = require('../models/Product');
const AIConfig = require('../models/AIConfig');
const { createJsonCompletion, providerOf } = require('../utils/textAiService');
const { buildMessages } = require('../utils/aiAssistTasks');
const { sendNotification } = require('../utils/notificationService');
const { getRegionalScope, locationInScope } = require('../utils/regionalScope');
const User = require('../models/User');

const REVIEW_MODERATOR_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
const REPLY_ALLOWED_ROLES = ['super_admin', 'admin', 'customer_support_manager', 'seller'];
const PRODUCT_COMMENT_VIEW_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'];
const FLAG_ADMIN_ROLES = ['super_admin', 'admin'];

const ROLE_DISPLAY_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  customer_support_manager: 'Technical Support Manager',
  seller: 'Seller',
};

function getRoleDisplayLabel(role) {
  if (ROLE_DISPLAY_LABELS[role]) return ROLE_DISPLAY_LABELS[role];
  return String(role || 'Staff')
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizePublicReplies(replies) {
  if (!Array.isArray(replies)) return [];
  return replies
    .filter((reply) => reply && reply.isApproved === true)
    .map((reply) => ({
      _id: reply._id,
      role: reply.role,
      roleLabel: reply.roleLabel || getRoleDisplayLabel(reply.role),
      comment: reply.comment,
      createdAt: reply.createdAt,
    }));
}

/**
 * PUBLIC: GET /api/reviews/product/:productId
 * Returns approved reviews + rating summary for a product.
 * Approved replies are sanitized to expose ONLY roleLabel (never replier's name).
 */
exports.getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const reviews = await ProductReview.find({ productId, isApproved: true })
      .populate('userId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const total = reviews.length;
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    const sanitizedReviews = reviews.map((r) => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      counts[star] += 1;
      sum += Number(r.rating) || 0;
      return {
        ...r,
        replies: sanitizePublicReplies(r.replies),
      };
    });
    const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

    return res.status(200).json({
      status: 'success',
      data: sanitizedReviews,
      summary: { total, average, counts },
    });
  } catch (error) {
    console.error('getProductReviews Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load product reviews.' });
  }
};

/**
 * PROTECTED (Any logged-in user): POST /api/reviews/product/:productId
 */
exports.createProductReview = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(productId).select('_id isApproved isActive');
    if (!product || !product.isApproved || !product.isActive) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const rating = Number(req.body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ status: 'error', message: 'Rating must be between 1 and 5.' });
    }

    const comment = String(req.body?.comment || '').trim();
    if (!comment) {
      return res.status(400).json({ status: 'error', message: 'Comment is required.' });
    }

    const title = String(req.body?.title || '').trim();

    const review = await ProductReview.create({
      productId,
      userId: req.user._id,
      userName: req.user.name || 'Customer',
      rating: Math.round(rating),
      title,
      comment,
      isApproved: false,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Review submitted! It will appear on the product page after approval.',
      data: review,
    });
  } catch (error) {
    console.error('createProductReview Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to submit review.' });
  }
};

/**
 * DASHBOARD (Products -> Comments tab): GET /api/reviews/product/:productId/manage
 * Returns all comments (approved & pending) and their replies for a specific product.
 * Sellers can only view comments on their own products.
 */
exports.getProductCommentsForManage = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(productId).select('_id sellerId sellerState sellerDistrict name').lean();
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const effectiveRole = getEffectiveRole(req);
    if (effectiveRole === 'seller' && String(product.sellerId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'You can only view comments on your own products.' });
    }

    // SPM/DPM may only view comments on products of sellers in their region.
    const regionalScope = getRegionalScope(req);
    if (regionalScope.isRegionalManager) {
      let state = product.sellerState || '';
      let district = product.sellerDistrict || '';
      if (!state && product.sellerId) {
        const seller = await User.findById(product.sellerId)
          .select('sellerStoreAddress.state sellerStoreAddress.district')
          .lean();
        state = seller?.sellerStoreAddress?.state || '';
        district = seller?.sellerStoreAddress?.district || '';
      }
      if (!locationInScope(regionalScope, state, district)) {
        return res.status(403).json({
          status: 'error',
          message: 'You can only view comments on products in your assigned area.',
        });
      }
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const approvalStatus = String(req.query.approvalStatus || '').trim().toLowerCase();

    const conditions = [{ productId }];
    if (approvalStatus === 'approved') {
      conditions.push({ isApproved: true });
    } else if (approvalStatus === 'pending' || approvalStatus === 'unapproved') {
      conditions.push({ isApproved: false });
    } else if (approvalStatus === 'flagged') {
      conditions.push({ isFlagged: true });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { comment: regex },
          { title: regex },
          { userName: regex },
          { 'replies.comment': regex },
        ],
      });
    }

    const filter = { $and: conditions };

    const [items, total] = await Promise.all([
      ProductReview.find(filter)
        .populate('userId', 'name email mobile')
        .populate('approvedBy', 'name')
        .populate('flaggedBy', 'name storeName')
        .populate('replies.userId', 'name')
        .populate('replies.approvedBy', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ProductReview.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getProductCommentsForManage Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load product comments.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM: GET /api/reviews
 * Paginated list of all comments with filter (?approvalStatus=all|approved|pending|pending_replies&flaggedOnly=true) & search.
 * flaggedOnly is restricted strictly to Admin and Super Admin.
 */
exports.getAllReviews = async (req, res) => {
  try {
    const effectiveRole = getEffectiveRole(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const approvalStatus = String(req.query.approvalStatus || '').trim().toLowerCase();
    const flaggedOnly = String(req.query.flaggedOnly || '').trim().toLowerCase() === 'true';

    if (flaggedOnly && !FLAG_ADMIN_ROLES.includes(effectiveRole)) {
      return res.status(403).json({
        status: 'error',
        message: 'Only Admin and Super Admin can view seller-flagged comments.',
      });
    }

    const conditions = [];
    if (flaggedOnly) {
      conditions.push({ isFlagged: true });
    }

    if (approvalStatus === 'approved') {
      conditions.push({ isApproved: true });
    } else if (approvalStatus === 'pending' || approvalStatus === 'unapproved') {
      conditions.push({ isApproved: false });
    } else if (approvalStatus === 'pending_replies') {
      conditions.push({ 'replies.isApproved': false });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const matchingProducts = await Product.find({ name: regex }).select('_id').lean();
      const prodIds = matchingProducts.map((p) => p._id);
      conditions.push({
        $or: [
          { comment: regex },
          { title: regex },
          { userName: regex },
          { flagReason: regex },
          { 'replies.comment': regex },
          ...(prodIds.length > 0 ? [{ productId: { $in: prodIds } }] : []),
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [items, total, flaggedCount] = await Promise.all([
      ProductReview.find(filter)
        .populate('productId', 'name slug sellerId')
        .populate('userId', 'name email mobile')
        .populate('approvedBy', 'name')
        .populate('flaggedBy', 'name email storeName')
        .populate('replies.userId', 'name')
        .populate('replies.approvedBy', 'name')
        .sort(flaggedOnly ? { flaggedAt: -1, createdAt: -1 } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ProductReview.countDocuments(filter),
      FLAG_ADMIN_ROLES.includes(effectiveRole)
        ? ProductReview.countDocuments({ isFlagged: true })
        : Promise.resolve(0),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      flaggedCount,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getAllReviews Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve reviews.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM / SELLER: POST /api/reviews/:id/replies
 * Sellers can only reply to comments on their own products, and seller replies require approval.
 */
exports.addReplyToReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const comment = String(req.body?.comment || '').trim();
    if (!comment) {
      return res.status(400).json({ status: 'error', message: 'Reply comment is required.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Comment not found.' });
    }

    const effectiveRole = getEffectiveRole(req);
    if (!REPLY_ALLOWED_ROLES.includes(effectiveRole)) {
      return res.status(403).json({ status: 'error', message: 'You are not allowed to reply to comments.' });
    }

    if (effectiveRole === 'seller') {
      const product = await Product.findById(review.productId).select('sellerId').lean();
      if (!product || String(product.sellerId) !== String(req.user._id)) {
        return res.status(403).json({ status: 'error', message: 'You can only reply to comments on your own products.' });
      }
    }

    const needsApproval = effectiveRole === 'seller';
    const roleLabel = getRoleDisplayLabel(effectiveRole);

    review.replies.push({
      userId: req.user._id,
      role: effectiveRole,
      roleLabel,
      comment,
      isApproved: !needsApproval,
      approvedBy: needsApproval ? null : req.user._id,
      approvedAt: needsApproval ? null : new Date(),
    });

    await review.save();

    return res.status(201).json({
      status: 'success',
      message: needsApproval
        ? 'Reply submitted! It will appear on the product page after admin approval.'
        : 'Reply posted successfully.',
      data: review,
    });
  } catch (error) {
    console.error('addReplyToReview Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to submit reply.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM: PATCH /api/reviews/:id/replies/:replyId/approval
 */
exports.toggleReplyApproval = async (req, res) => {
  try {
    const { id, replyId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Comment not found.' });
    }

    const reply = review.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ status: 'error', message: 'Reply not found.' });
    }

    const nextApproved = req.body?.isApproved !== undefined ? Boolean(req.body.isApproved) : !reply.isApproved;
    const reason = String(req.body?.reason || req.body?.approvalNote || '').trim();
    if (!nextApproved && !reason) {
      return res.status(400).json({ status: 'error', message: 'A rejection reason is required when unapproving a reply.' });
    }

    reply.isApproved = nextApproved;
    reply.approvedBy = nextApproved ? req.user._id : null;
    reply.approvedAt = nextApproved ? new Date() : null;
    await review.save();

    if (!nextApproved && reply.userId) {
      await sendNotification({
        recipients: [reply.userId],
        actorId: req.user._id,
        type: 'reply_rejected',
        title: 'Reply rejected',
        message: `Your reply was rejected. Reason: ${reason}`,
        entityType: 'product_review_reply',
        entityId: review._id,
        actionUrl: '#dashboard',
        metadata: { reviewId: review._id, replyId: reply._id, reason },
        excludeActor: true,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: nextApproved ? 'Reply approved.' : 'Reply unapproved and author notified.',
      data: review,
    });
  } catch (error) {
    console.error('toggleReplyApproval Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update reply approval.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM / SELLER (own reply): DELETE /api/reviews/:id/replies/:replyId
 */
exports.deleteReply = async (req, res) => {
  try {
    const { id, replyId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Comment not found.' });
    }

    const reply = review.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ status: 'error', message: 'Reply not found.' });
    }

    const effectiveRole = getEffectiveRole(req);
    if (effectiveRole === 'seller') {
      const product = await Product.findById(review.productId).select('sellerId').lean();
      const isOwnProduct = product && String(product.sellerId) === String(req.user._id);
      const isOwnReply = String(reply.userId) === String(req.user._id);
      if (!isOwnProduct || !isOwnReply) {
        return res.status(403).json({ status: 'error', message: 'You can only delete your own replies.' });
      }
    }

    reply.deleteOne();
    await review.save();

    return res.status(200).json({
      status: 'success',
      message: 'Reply deleted successfully.',
    });
  } catch (error) {
    console.error('deleteReply Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete reply.' });
  }
};

/**
 * SELLER: PATCH /api/reviews/:id/flag
 * Flags a comment on the seller's product to Admin / Super Admin.
 */
exports.flagReviewBySeller = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Comment not found.' });
    }

    const product = await Product.findById(review.productId).select('sellerId').lean();
    if (!product || String(product.sellerId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'You can only flag comments on your own products.' });
    }

    const reason = String(req.body?.reason || '').trim();
    review.isFlagged = true;
    review.flaggedBy = req.user._id;
    review.flaggedAt = new Date();
    review.flagReason = reason;
    review.flagResolvedBy = null;
    review.flagResolvedAt = null;
    await review.save();

    return res.status(200).json({
      status: 'success',
      message: 'Comment flagged to Admin for review.',
      data: review,
    });
  } catch (error) {
    console.error('flagReviewBySeller Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to flag comment.' });
  }
};

/**
 * ADMIN / SUPER ADMIN: PATCH /api/reviews/:id/unflag
 * Dismisses / resolves a seller flag on a comment.
 */
exports.resolveReviewFlag = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Comment not found.' });
    }

    review.isFlagged = false;
    review.flagResolvedBy = req.user._id;
    review.flagResolvedAt = new Date();
    await review.save();

    return res.status(200).json({
      status: 'success',
      message: 'Flag dismissed.',
      data: review,
    });
  } catch (error) {
    console.error('resolveReviewFlag Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to dismiss flag.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM: PATCH /api/reviews/:id/approval
 */
exports.toggleReviewApproval = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Review not found.' });
    }

    const nextApproved = req.body?.isApproved !== undefined ? Boolean(req.body.isApproved) : !review.isApproved;
    const reason = String(req.body?.reason || req.body?.approvalNote || '').trim();
    if (!nextApproved && !reason) {
      return res.status(400).json({ status: 'error', message: 'A rejection reason is required when unapproving a comment/review.' });
    }

    review.isApproved = nextApproved;
    review.approvedBy = nextApproved ? req.user._id : null;
    review.approvedAt = nextApproved ? new Date() : null;
    await review.save();

    if (!nextApproved && review.userId) {
      await sendNotification({
        recipients: [review.userId],
        actorId: req.user._id,
        type: 'review_rejected',
        title: 'Comment rejected',
        message: `Your comment/review was rejected. Reason: ${reason}`,
        entityType: 'product_review',
        entityId: review._id,
        actionUrl: '#dashboard',
        metadata: { reviewId: review._id, reason },
        excludeActor: true,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: nextApproved ? 'Comment approved.' : 'Comment unapproved and author notified.',
      data: review,
    });
  } catch (error) {
    console.error('toggleReviewApproval Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update comment approval.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM: PUT /api/reviews/:id
 */
exports.updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const review = await ProductReview.findById(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Review not found.' });
    }

    if (req.body?.rating !== undefined) {
      const r = Number(req.body.rating);
      if (!Number.isFinite(r) || r < 1 || r > 5) {
        return res.status(400).json({ status: 'error', message: 'Rating must be between 1 and 5.' });
      }
      review.rating = Math.round(r);
    }
    if (req.body?.title !== undefined) review.title = String(req.body.title || '').trim();
    if (req.body?.comment !== undefined) {
      const c = String(req.body.comment || '').trim();
      if (!c) {
        return res.status(400).json({ status: 'error', message: 'Comment cannot be empty.' });
      }
      review.comment = c;
    }

    await review.save();
    return res.status(200).json({
      status: 'success',
      message: 'Comment updated successfully.',
      data: review,
    });
  } catch (error) {
    console.error('updateReview Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update comment.' });
  }
};

/**
 * ADMIN / SUPER ADMIN / CSM: DELETE /api/reviews/:id
 */
exports.deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
    }

    const review = await ProductReview.findByIdAndDelete(id);
    if (!review) {
      return res.status(404).json({ status: 'error', message: 'Review not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Comment deleted successfully.',
    });
  } catch (error) {
    console.error('deleteReview Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete comment.' });
  }
};

const FALLBACK_RANDOM_NAMES = [
  'Aarav Mehta', 'Diya Nair', 'Kabir Kulkarni', 'Meera Joshi', 'Rohan Deshmukh',
  'Ananya Iyer', 'Siddharth Rao', 'Kavya Menon', 'Vivaan Sharma', 'Nandini Reddy',
  'Aditya Chatterjee', 'Ishita Banerjee', 'Arjun Malhotra', 'Tanvi Kapoor', 'Pranav Patil',
  'Riya Sengupta', 'Nikhil Verma', 'Shreya Pillai', 'Karan Bhatia', 'Pooja Agarwal',
  'Sana Khan', 'Rahul Ghosh', 'Ira Saxena', 'Dev Shukla', 'Lata Mishra',
  'Farhan Qureshi', 'Gauri Kulkarni', 'Manish Trivedi', 'Leela Naik', 'Harsh Shetty',
  'Zoya Khan', 'Aman Chauhan', 'Nisha Patel', 'Vishal Sinha', 'Asha Krishnan',
];

const DAY_MS = 24 * 60 * 60 * 1000;
const REVIEW_DATE_SPREAD_DAYS = 30;
const AI_BATCH_SIZE = 6;

const SUPPORTED_COMMENT_LANGUAGES = ['english', 'hindi', 'assamese', 'bangla'];
const COMMENT_LANGUAGE_ALIASES = {
  en: 'english',
  english: 'english',
  hi: 'hindi',
  hindi: 'hindi',
  as: 'assamese',
  assamese: 'assamese',
  bn: 'bangla',
  bangla: 'bangla',
  bengali: 'bangla',
};

function normalizeCommentLanguages(value) {
  let raw = value;
  if (typeof raw === 'string') raw = raw.split(',');
  if (!Array.isArray(raw)) return [...SUPPORTED_COMMENT_LANGUAGES];

  const requested = [];
  raw.forEach((item) => {
    const key = String(item || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const language = COMMENT_LANGUAGE_ALIASES[key] || COMMENT_LANGUAGE_ALIASES[key.replace(/_/g, '')];
    if (language && !requested.includes(language)) requested.push(language);
  });

  return requested.length > 0 ? requested : [...SUPPORTED_COMMENT_LANGUAGES];
}

function nextBatchCounts(missingPositive, missingNegative, maxBatch = AI_BATCH_SIZE) {
  const totalMissing = Math.max(0, missingPositive) + Math.max(0, missingNegative);
  if (totalMissing === 0) return { requestedPositive: 0, requestedNegative: 0, requestedTotal: 0 };

  const requestedTotal = Math.min(maxBatch, totalMissing);
  let requestedPositive = Math.min(
    missingPositive,
    Math.max(0, Math.round(requestedTotal * (missingPositive / totalMissing)))
  );
  let requestedNegative = Math.min(missingNegative, requestedTotal - requestedPositive);
  let remaining = requestedTotal - requestedPositive - requestedNegative;

  while (remaining > 0) {
    if (requestedPositive < missingPositive) {
      requestedPositive += 1;
      remaining -= 1;
    } else if (requestedNegative < missingNegative) {
      requestedNegative += 1;
      remaining -= 1;
    } else {
      break;
    }
  }

  return { requestedPositive, requestedNegative, requestedTotal: requestedPositive + requestedNegative };
}

function shuffledCopy(list) {
  const out = Array.isArray(list) ? [...list] : [];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function randomInt(min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function clampInt(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function classifyCommentSentiment(item) {
  const explicit = String(item?.sentiment || '').trim().toLowerCase();
  if (explicit === 'positive') return 'positive';
  if (explicit === 'negative') return 'negative';
  const rating = Number(item?.rating);
  if (Number.isFinite(rating)) {
    if (rating >= 4) return 'positive';
    if (rating >= 1 && rating <= 2) return 'negative';
    if (explicit === 'neutral' || rating === 3) return 'neutral';
  }
  return explicit === 'neutral' ? 'neutral' : 'unknown';
}

function normalizeGeneratedComment(item) {
  const comment = String(item?.comment || '').trim();
  if (!comment) return null;
  const rawRating = Number(item?.rating);
  return {
    comment,
    title: String(item?.title || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    userName: String(item?.userName || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    sentiment: classifyCommentSentiment(item),
    ratingRaw: Number.isFinite(rawRating) ? rawRating : NaN,
  };
}

const FALLBACK_POSITIVE_COMMENTS = [
  { title: 'Simple to start', comment: 'It was simpler to get started than I expected. I did not need anything extra to try the basic use case.' },
  { title: 'Useful day to day', comment: 'I use it in my routine now. It handles the straightforward things without getting in my way.' },
  { title: 'No major hassles', comment: 'No major trouble has come up. It has done what I wanted in normal use.' },
  { title: 'Sensible purchase', comment: 'It is a sensible purchase for my needs. I am not finding reasons to complicate it.' },
  { title: 'Easy to live with', comment: 'It is easy to live with. I do not have to adjust my routine just to accommodate it.' },
  { title: 'Better than feared', comment: 'It has turned out better than I feared. The basic experience has been smooth.' },
  { title: 'Worth keeping', comment: 'I would keep it. It does its job without asking much from me.' },
  { title: 'A practical choice', comment: 'It is a practical choice. I prefer simple purchases like this to something I have to fight.' },
  { title: 'Quietly useful', comment: 'It has worked in ordinary use. Nothing needs extra attention each time.' },
  { title: 'Satisfied so far', comment: 'I am satisfied so far. It has not created any problems in my regular use.' },
  { title: 'Matches my needs', comment: 'It matches my needs well enough. I do not feel like I picked the wrong option.' },
  { title: 'No regrets', comment: 'No regrets so far. It is not complicated when I only need the basics.' },
];

const FALLBACK_NEGATIVE_COMMENTS = [
  { title: 'Instructions need clarity', comment: 'The instructions could have been clearer. I spent extra time checking how to get started.' },
  { title: 'Value feels average', comment: 'It works, but I expected a little more for the price. The value feels only average.' },
  { title: 'Setup took time', comment: 'Setup was not as straightforward as I hoped. Once sorted, it has not caused other problems.' },
  { title: 'Packaging was damaged', comment: 'The packaging was not in the best shape when it arrived. The item itself seems okay, but unpacking was messy.' },
  { title: 'Too many steps', comment: 'It works, but a few things feel unnecessarily complicated. Simple use would be better.' },
  { title: 'Expectations not met', comment: 'It is okay, but not quite what I expected from the description. I would like clearer details.' },
  { title: 'Not completely intuitive', comment: 'It takes time to get used to. The first few uses were not as intuitive as I wanted.' },
  { title: 'Could be simpler', comment: 'The basic use case works, but I wish it were easier to adjust. It could offer a little more convenience.' },
  { title: 'Not my preference', comment: 'It does the job, but it is not my preferred way of doing things. I would choose something simpler for myself.' },
  { title: 'Some friction', comment: 'There are small annoyances in regular use. Nothing disastrous, but it could have been smoother.' },
  { title: 'Guidance could be better', comment: 'The available guidance could be clearer. I had to work out part of the setup myself.' },
  { title: 'Minor niggles', comment: 'There are minor niggles rather than anything serious. I would not call it a poor product, just less convenient.' },
];

const FALLBACK_MULTILINGUAL_COMMENTS = {
  hindi: {
    positive: [
      { title: 'आसान शुरुआत', comment: 'शुरू करना मुझे उम्मीद से आसान लगा। बुनियादी उपयोग के लिए कुछ अलग नहीं करना पड़ा।' },
      { title: 'रोज़मर्रा में काम आया', comment: 'मैं इसे अपनी रोज़मर्रा की दिनचर्या में इस्तेमाल कर रहा हूँ। आसान कामों में यह रास्ते में नहीं आता।' },
      { title: 'कोई बड़ी परेशानी नहीं', comment: 'अब तक कोई बड़ी दिक्कत नहीं आई। सामान्य उपयोग में यह काम दे रहा है।' },
      { title: 'समझदार खरीद', comment: 'मेरी ज़रूरतों के लिए यह समझदार खरीद है। मुझे इसे और जटिल बनाने की ज़रूरत नहीं मिल रही।' },
    ],
    negative: [
      { title: 'निर्देश और स्पष्टता', comment: 'निर्देशों को और साफ़ लिखा जा सकता था। शुरू करने के लिए मुझे अतिरिक्त समय लगा।' },
      { title: 'औसत मूल्य', comment: 'यह काम करता है, लेकिन इस कीमत पर मुझे और उम्मीद थी। मूल्य सिर्फ़ औसत लगता है।' },
      { title: 'सेटअप में समय', comment: 'सेटअप मुझे उम्मीद से आसान नहीं लगा। ठीक होने के बाद और दिक्कत नहीं आई।' },
      { title: 'पैकेजिंग', comment: 'पैकेजिंग पहले जैसी अच्छी नहीं थी। सामान ठीक लगता है, लेकिन खोलना थोड़ा परेशान करने वाला था।' },
    ],
  },
  assamese: {
    positive: [
      { title: 'সহজ আৰম্ভ', comment: 'আৰম্ভ কৰা আশাতকৈ সহজ লাগিল। সাধাৰণ ব্যৱহাৰৰ বাবে বেছি একো কৰাৰ প্ৰয়োজন নহ’ল।' },
      { title: 'দৈনন্দিন ব্যৱহাৰ', comment: 'মই এইটো মোৰ দৈনন্দিন জীৱনত ব্যৱহাৰ কৰি আছোঁ। সহজ কামবোৰত ই বাধা নিদিয়ে।' },
      { title: 'ডাঙৰ সমস্যা নাই', comment: 'এতিয়ালৈকে কোনো ডাঙৰ সমস্যা নহ’ল। স্বাভাৱিক ব্যৱহাৰত এইটো কাম কৰিছে।' },
      { title: 'বুজি পোৱা ক্ৰয়', comment: 'মোৰ প্ৰয়োজনৰ বাবে এইটো বুজি পোৱা ক্ৰয়। এইটোক অধিক জটিল কৰাৰ প্ৰয়োজন নাই।' },
    ],
    negative: [
      { title: 'নিৰ্দেশনা স্পষ্ট কৰক', comment: 'নিৰ্দেশনাবোৰ অধিক স্পষ্ট হ’ব পাৰিলেহেঁতেন। আৰম্ভ কৰিবলৈ মোৰ অতিৰিক্ত সময় লাগিল।' },
      { title: 'মূল্য সাধাৰণ', comment: 'এইটো কাম কৰে, কিন্তু দামৰ বিচাৰত মোৰ অধিক আশা আছিল। মূল্য মাত্ৰ সাধাৰণ লাগে।' },
      { title: 'ছেটআপত সময়', comment: 'ছেটআপ আশাতকৈ সহজ নহ’ল। ঠিক হ’লে আৰু সমস্যা নহ’ল।' },
      { title: 'পেকেজিং', comment: 'পেকেজিং আগৰ দৰে ভাল নহ’ল। বস্তুটো ঠিক আছে, কিন্তু খোলাটো বিৰক্তিকৰ।' },
    ],
  },
  bangla: {
    positive: [
      { title: 'সহজ শুরু', comment: 'শুরু করা ভাবার চেয়ে সহজ লাগল। সাধারণ ব্যবহারের জন্য আলাদা কিছু করতে হয়নি।' },
      { title: 'প্রতিদিনের কাজে', comment: 'আমি এটা প্রতিদিনের রুটিনে ব্যবহার করছি। সহজ কাজগুলোয় এটা বাধা হয় না।' },
      { title: 'বড় সমস্যা নেই', comment: 'এখনো কোনো বড় সমস্যা হয়নি। স্বাভাবিক ব্যবহারে এটা কাজ করছে।' },
      { title: 'বোধগম্য কেনাকাটা', comment: 'আমার প্রয়োজনের জন্য এটা বোধগম্য কেনাকাটা। এটাকে আরও জটিল করার দরকার পড়ছে না।' },
    ],
    negative: [
      { title: 'নির্দেশনা আরও পরিষ্কার', comment: 'নির্দেশনাগুলো আরও পরিষ্কার হতে পারত। শুরু করতে আমার বাড়তি সময় লেগেছে।' },
      { title: 'মূল্য সাধারণ', comment: 'এটা কাজ করে, কিন্তু দামের তুলনায় আমি আরও আশা করেছিলাম। মূল্য মাত্র সাধারণ লাগে।' },
      { title: 'সেটআপে সময়', comment: 'সেটআপ ভাবার চেয়ে সহজ ছিল না। ঠিক হলে আর সমস্যা হয়নি।' },
      { title: 'প্যাকেজিং', comment: 'প্যাকেজিং আগের মতো ভালো ছিল না। জিনিসটা ঠিক আছে, তবে খোলা ঝামেলার।' },
    ],
  },
};

function fallbackGeneratedComments(sentiment, count, languages = SUPPORTED_COMMENT_LANGUAGES) {
  const requestedLanguages = normalizeCommentLanguages(languages);
  const poolsByLanguage = {
    english: {
      positive: FALLBACK_POSITIVE_COMMENTS,
      negative: FALLBACK_NEGATIVE_COMMENTS,
    },
    ...FALLBACK_MULTILINGUAL_COMMENTS,
  };
  const pools = requestedLanguages.map((language) => ({
    language,
    templates: shuffledCopy(poolsByLanguage[language]?.[sentiment] || poolsByLanguage.english[sentiment]),
  }));
  const languageCycle = shuffledCopy(requestedLanguages);
  const perLanguageIndex = {};
  const output = [];

  for (let idx = 0; idx < count; idx += 1) {
    const language = languageCycle[idx % languageCycle.length];
    const poolEntry = pools.find((entry) => entry.language === language) || pools[0];
    const templateIndex = perLanguageIndex[language] || 0;
    const template = poolEntry.templates[templateIndex % poolEntry.templates.length];
    perLanguageIndex[language] = templateIndex + 1;
    output.push({
      comment: template.comment,
      title: template.title,
      userName: '',
      sentiment,
      ratingRaw: sentiment === 'positive' ? randomInt(4, 5) : randomInt(1, 2),
    });
  }
  return output;
}

function distributeAcrossLanguages(selected, languages) {
  const requestedLanguages = normalizeCommentLanguages(languages);
  const assignments = { positive: shuffledCopy(requestedLanguages), negative: shuffledCopy(requestedLanguages) };
  const counters = { positive: 0, negative: 0 };

  return selected.map(({ item, sentiment }) => {
    const pool = assignments[sentiment];
    const language = pool[counters[sentiment] % pool.length];
    counters[sentiment] += 1;

    if (language === 'english') {
      const hasIndicScript = /[\u0900-\u09FF]/.test(`${item.title || ''} ${item.comment || ''}`);
      if (!hasIndicScript) return { item, sentiment };
      const template = fallbackGeneratedComments(sentiment, 1, ['english'])[0];
      return { item: { ...item, title: template.title, comment: template.comment }, sentiment };
    }

    const template = fallbackGeneratedComments(sentiment, 1, [language])[0];
    return {
      item: { ...item, title: template.title, comment: template.comment },
      sentiment,
    };
  });
}

function pickUniqueName(rawName, usedNames, fallbackNames, pickIndex) {
  const normalize = (value) => String(value || '').trim().toLowerCase();
  let candidate = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!candidate || usedNames.has(normalize(candidate))) {
    const fallback = fallbackNames.find((name) => !usedNames.has(normalize(name)));
    candidate =
      fallback ||
      `${FALLBACK_RANDOM_NAMES[pickIndex % FALLBACK_RANDOM_NAMES.length]} ${Math.floor(pickIndex / FALLBACK_RANDOM_NAMES.length) + 1}`;
  }
  usedNames.add(normalize(candidate));
  return candidate;
}

function ratingForGeneratedComment(item, sentiment) {
  const rawRating = Number(item?.ratingRaw ?? item?.rating);
  const rounded = Number.isFinite(rawRating) ? Math.round(rawRating) : NaN;
  if (sentiment === 'positive') {
    return rounded === 4 || rounded === 5 ? rounded : randomInt(4, 5);
  }
  if (sentiment === 'negative') {
    return rounded === 1 || rounded === 2 ? rounded : randomInt(1, 2);
  }
  return Number.isFinite(rounded) ? clampInt(rounded, 1, 5) : randomInt(4, 5);
}

function randomReviewTimestamp(nowMs) {
  const start = Math.max(0, nowMs - REVIEW_DATE_SPREAD_DAYS * DAY_MS);
  const span = Math.max(0, nowMs - start);
  return new Date(start + Math.floor(Math.random() * (span + 1)));
}

/**
 * ADMIN / SUPER ADMIN: POST /api/reviews/product/:productId/generate-ai
 * Generates positive and negative product comments with random non-real user names using Text AI.
 */
exports.generateAiProductComments = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const totalCount = Math.max(1, Math.min(30, parseInt(req.body?.totalCount, 10) || 5));
    const rawPositivePercent = Number(req.body?.positivePercent);
    const positivePercent = Number.isFinite(rawPositivePercent)
      ? Math.max(0, Math.min(100, rawPositivePercent))
      : 80;
    const positiveCount = Math.round((totalCount * positivePercent) / 100);
    const negativeCount = totalCount - positiveCount;
    const autoApprove = req.body?.autoApprove !== undefined ? Boolean(req.body.autoApprove) : true;
    const requestedLanguages = normalizeCommentLanguages(req.body?.languages ?? req.body?.language);

    const product = await Product.findById(productId)
      .populate('categoryId', 'name')
      .select('name shortDescription description brand categoryId sellingPrice')
      .lean();
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const config = await AIConfig.findOne({ key: 'default' });
    const textConfig = config?.text?.toObject ? config.text.toObject() : config?.text;
    const provider = textConfig ? providerOf(textConfig) : 'openai';

    if (!textConfig || !textConfig.enabled) {
      return res.status(503).json({
        status: 'fail',
        code: 'AI_NOT_CONFIGURED',
        message: 'Text AI is disabled. Enable it in Dashboard → AI Configuration → Text AI.',
      });
    }
    if (provider === 'openai' && !String(textConfig.apiKey || '').trim()) {
      return res.status(503).json({
        status: 'fail',
        code: 'AI_NOT_CONFIGURED',
        message: 'The Text AI API key is missing. Add it in Dashboard → AI Configuration → Text AI.',
      });
    }
    if (!textConfig.defaultModel && !textConfig.models?.length) {
      return res.status(503).json({
        status: 'fail',
        code: 'AI_NOT_CONFIGURED',
        message: 'No text model is selected in Dashboard → AI Configuration → Text AI.',
      });
    }

    const productContext = {
      productName: product.name || '',
      brand: product.brand || '',
      category: product.categoryId?.name || '',
      shortDescription: product.shortDescription || '',
      description: String(product.description || '').slice(0, 800),
      sellingPrice: product.sellingPrice || 0,
    };

    const { task } = buildMessages(
      'product_comments',
      { totalCount, positiveCount, negativeCount },
      productContext
    );

    const matchingFor = (items, sentiment, count) =>
      items.filter((c) => c.sentiment === sentiment).slice(0, count);

    let normalizedComments = [];
    let chosenPositives = [];
    let chosenNegatives = [];
    let lastProviderError = null;
    let generationRounds = 0;

    // Small rounds are substantially more reliable than asking one response to contain the whole batch.
    const maxGenerationRounds = Math.max(12, totalCount + 10);
    while (
      (chosenPositives.length < positiveCount || chosenNegatives.length < negativeCount) &&
      generationRounds < maxGenerationRounds
    ) {
      const missingPositive = positiveCount - chosenPositives.length;
      const missingNegative = negativeCount - chosenNegatives.length;
      const { requestedPositive, requestedNegative, requestedTotal } = nextBatchCounts(
        missingPositive,
        missingNegative,
        AI_BATCH_SIZE
      );
      generationRounds += 1;

      try {
        const roundMessages = buildMessages(
          'product_comments',
          {
            totalCount: requestedTotal,
            positiveCount: requestedPositive,
            negativeCount: requestedNegative,
            languages: requestedLanguages,
          },
          {
            ...productContext,
            avoidUserNames: normalizedComments.map((c) => c.userName).filter(Boolean).slice(0, 20),
            avoidTitles: normalizedComments.map((c) => c.title).filter(Boolean).slice(0, 20),
            avoidCommentOpenings: normalizedComments.map((c) => c.comment.slice(0, 120)).slice(0, 20),
          }
        ).messages;
        roundMessages[1] = {
          ...roundMessages[1],
          content: `${roundMessages[1].content}\nADDITIONAL BATCH INSTRUCTION: This is part of a larger batch. Produce ONLY the ${requestedTotal} requested comments (${requestedPositive} positive, ${requestedNegative} negative); do not repeat any name, title, phrasing or opening already used in TASK DATA. Keep each comment entirely in one selected language and distribute ${requestedLanguages.join(', ')} across the larger batch.`,
        };

        const roundResult = await createJsonCompletion(textConfig, roundMessages, {
          temperature: task.temperature,
          maxTokens: Math.max(600, requestedTotal * 300),
        });
        const roundComments = (Array.isArray(roundResult?.comments) ? roundResult.comments : [])
          .map(normalizeGeneratedComment)
          .filter(Boolean);
        normalizedComments = [...normalizedComments, ...roundComments];
        chosenPositives = matchingFor(normalizedComments, 'positive', positiveCount);
        chosenNegatives = matchingFor(normalizedComments, 'negative', negativeCount);
      } catch (providerError) {
        lastProviderError = providerError;
        console.warn(`AI product comment generation round ${generationRounds} failed:`, providerError.message);
      }
    }

    if (normalizedComments.length === 0) {
      if (lastProviderError) {
        return res.status(502).json({
          status: 'fail',
          code: 'AI_PROVIDER_ERROR',
          message: lastProviderError.message || 'The text AI provider failed to generate comments.',
        });
      }
      return res.status(502).json({
        status: 'fail',
        message: 'AI returned no comments. Please try again.',
      });
    }

    // If the provider repeatedly omits a requested sentiment, fill only matching safe fillers—never mismatched content.
    const positiveShortfall = positiveCount - chosenPositives.length;
    const negativeShortfall = negativeCount - chosenNegatives.length;
    if (positiveShortfall > 0) {
      chosenPositives = [...chosenPositives, ...fallbackGeneratedComments('positive', positiveShortfall, requestedLanguages)];
    }
    if (negativeShortfall > 0) {
      chosenNegatives = [...chosenNegatives, ...fallbackGeneratedComments('negative', negativeShortfall, requestedLanguages)];
    }

    // Interleave positive and negative comments randomly instead of clustering by sentiment.
    const selected = distributeAcrossLanguages(
      shuffledCopy([
        ...chosenPositives.map((item) => ({ item, sentiment: 'positive' })),
        ...chosenNegatives.map((item) => ({ item, sentiment: 'negative' })),
      ]).slice(0, totalCount),
      requestedLanguages
    );

    const usedNames = new Set();
    const usedTitles = new Set();
    const shuffledFallbackNames = shuffledCopy(FALLBACK_RANDOM_NAMES);

    const nowMs = Date.now();

    // Spread reviews across recent history with per-comment timestamps instead of one insertion time.
    const docs = selected.map(({ item, sentiment }, idx) => {
      const createdAt = randomReviewTimestamp(nowMs);
      const titleKey = item.title.trim().toLowerCase();
      let title = item.title;
      if (titleKey) {
        if (usedTitles.has(titleKey)) title = '';
        else usedTitles.add(titleKey);
      }

      const userName = pickUniqueName(item.userName, usedNames, shuffledFallbackNames, idx);
      const rating = ratingForGeneratedComment(item, sentiment);

      return {
        productId,
        userId: null,
        isAiGenerated: true,
        userName,
        rating,
        title,
        comment: item.comment,
        isApproved: autoApprove,
        approvedBy: autoApprove ? req.user._id : null,
        approvedAt: autoApprove ? new Date(createdAt.getTime()) : null,
        createdAt,
        updatedAt: new Date(createdAt.getTime()),
      };
    });

    if (docs.length === 0) {
      return res.status(502).json({
        status: 'fail',
        message: 'AI did not produce any valid comments. Please try again.',
      });
    }

    const inserted = await ProductReview.insertMany(docs);
    const actualPositive = docs.filter((d) => d.rating >= 4).length;
    const actualNegative = docs.filter((d) => d.rating <= 2).length;

    return res.status(201).json({
      status: 'success',
      message: `Generated ${inserted.length} AI comment(s) (${actualPositive} positive, ${actualNegative} negative).`,
      data: inserted,
      summary: {
        total: inserted.length,
        positiveCount: actualPositive,
        negativeCount: actualNegative,
      },
    });
  } catch (error) {
    console.error('generateAiProductComments Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to generate AI comments.' });
  }
};

exports.REVIEW_MODERATOR_ROLES = REVIEW_MODERATOR_ROLES;
