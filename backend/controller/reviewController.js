const mongoose = require('mongoose');
const ProductReview = require('../models/ProductReview');
const Product = require('../models/Product');
const AIConfig = require('../models/AIConfig');
const { createJsonCompletion, providerOf } = require('../utils/textAiService');
const { buildMessages } = require('../utils/aiAssistTasks');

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

    const product = await Product.findById(productId).select('_id sellerId name').lean();
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const effectiveRole = getEffectiveRole(req);
    if (effectiveRole === 'seller' && String(product.sellerId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'You can only view comments on your own products.' });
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
    reply.isApproved = nextApproved;
    reply.approvedBy = nextApproved ? req.user._id : null;
    reply.approvedAt = nextApproved ? new Date() : null;
    await review.save();

    return res.status(200).json({
      status: 'success',
      message: nextApproved ? 'Reply approved.' : 'Reply unapproved.',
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
    review.isApproved = nextApproved;
    review.approvedBy = nextApproved ? req.user._id : null;
    review.approvedAt = nextApproved ? new Date() : null;
    await review.save();

    return res.status(200).json({
      status: 'success',
      message: nextApproved ? 'Comment approved.' : 'Comment unapproved.',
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
];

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

    const { task, messages } = buildMessages(
      'product_comments',
      { totalCount, positiveCount, negativeCount },
      {
        productName: product.name || '',
        brand: product.brand || '',
        category: product.categoryId?.name || '',
        shortDescription: product.shortDescription || '',
        description: String(product.description || '').slice(0, 800),
        sellingPrice: product.sellingPrice || 0,
      }
    );

    let aiResult;
    try {
      aiResult = await createJsonCompletion(textConfig, messages, {
        temperature: task.temperature,
        maxTokens: task.maxTokens,
      });
    } catch (aiError) {
      return res.status(502).json({
        status: 'fail',
        code: 'AI_PROVIDER_ERROR',
        message: aiError.message || 'The text AI provider failed to generate comments.',
      });
    }

    const rawComments = Array.isArray(aiResult?.comments) ? aiResult.comments : [];
    if (rawComments.length === 0) {
      return res.status(502).json({
        status: 'fail',
        message: 'AI returned no comments. Please try again.',
      });
    }

    const positives = rawComments.filter((c) => c?.sentiment === 'positive' || Number(c?.rating) >= 4);
    const negatives = rawComments.filter((c) => c?.sentiment === 'negative' || (Number(c?.rating) >= 1 && Number(c?.rating) <= 2));
    const selected = [
      ...positives.slice(0, positiveCount),
      ...negatives.slice(0, negativeCount),
    ];

    // Fill any shortfall from remaining AI items so totalCount is respected
    if (selected.length < totalCount) {
      const used = new Set(selected);
      for (const item of rawComments) {
        if (selected.length >= totalCount) break;
        if (!used.has(item)) {
          selected.push(item);
          used.add(item);
        }
      }
    }

    const now = new Date();
    const docs = selected
      .slice(0, totalCount)
      .map((item, idx) => {
        const commentText = String(item?.comment || '').trim();
        if (!commentText) return null;
        const isNegativeSlot = idx >= positiveCount;
        const rawRating = Number(item?.rating);
        let rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : isNegativeSlot ? 2 : 5;
        if (item?.sentiment === 'positive' && rating < 4) rating = 5;
        if (item?.sentiment === 'negative' && rating > 2) rating = 2;

        const userName =
          String(item?.userName || '').trim() ||
          FALLBACK_RANDOM_NAMES[idx % FALLBACK_RANDOM_NAMES.length];

        return {
          productId,
          userId: null,
          isAiGenerated: true,
          userName,
          rating,
          title: String(item?.title || '').trim(),
          comment: commentText,
          isApproved: autoApprove,
          approvedBy: autoApprove ? req.user._id : null,
          approvedAt: autoApprove ? now : null,
        };
      })
      .filter(Boolean);

    if (docs.length === 0) {
      return res.status(502).json({
        status: 'fail',
        message: 'AI did not produce any valid comments. Please try again.',
      });
    }

    const inserted = await ProductReview.insertMany(docs);
    const actualPositive = docs.filter((d) => d.rating >= 4).length;
    const actualNegative = docs.length - actualPositive;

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
