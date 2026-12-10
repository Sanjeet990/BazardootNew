const mongoose = require('mongoose');

const ReviewReplySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Replier user is required'],
    },
    role: {
      type: String,
      required: [true, 'Replier role is required'],
      trim: true,
    },
    roleLabel: {
      type: String,
      required: [true, 'Role label is required'],
      trim: true,
    },
    comment: {
      type: String,
      required: [true, 'Reply comment is required'],
      trim: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const ProductReviewSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required'],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    isAiGenerated: {
      type: Boolean,
      default: false,
    },
    userName: {
      type: String,
      trim: true,
      default: 'Customer',
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    comment: {
      type: String,
      required: [true, 'Comment is required'],
      trim: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    replies: {
      type: [ReviewReplySchema],
      default: [],
    },
    isFlagged: {
      type: Boolean,
      default: false,
      index: true,
    },
    flaggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    flaggedAt: {
      type: Date,
      default: null,
    },
    flagReason: {
      type: String,
      trim: true,
      default: '',
    },
    flagResolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    flagResolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ProductReview', ProductReviewSchema);
