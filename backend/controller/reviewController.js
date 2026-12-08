const mongoose = require('mongoose');
const ProductReview = require('../models/ProductReview');
const Product = require('../models/Product');

const REVIEW_MODERATOR_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * PUBLIC: GET /api/reviews/product/:productId
 * Returns approved reviews + rating summary for a product.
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
    for (const r of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      counts[star] += 1;
      sum += Number(r.rating) || 0;
    }
    const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

    return res.status(200).json({
      status: 'success',
      data: reviews,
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
 * ADMIN / SUPER ADMIN / CSM: GET /api/reviews
 * Paginated list of all comments with filter (?approvalStatus=all|approved|pending) & search.
 */
exports.getAllReviews = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const approvalStatus = String(req.query.approvalStatus || '').trim().toLowerCase();

    const conditions = [];
    if (approvalStatus === 'approved') {
      conditions.push({ isApproved: true });
    } else if (approvalStatus === 'pending' || approvalStatus === 'unapproved') {
      conditions.push({ isApproved: false });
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
          ...(prodIds.length > 0 ? [{ productId: { $in: prodIds } }] : []),
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [items, total] = await Promise.all([
      ProductReview.find(filter)
        .populate('productId', 'name slug')
        .populate('userId', 'name email mobile')
        .populate('approvedBy', 'name')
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
    console.error('getAllReviews Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve reviews.' });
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

exports.REVIEW_MODERATOR_ROLES = REVIEW_MODERATOR_ROLES;
