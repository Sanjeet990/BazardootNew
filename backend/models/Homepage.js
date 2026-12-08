const mongoose = require('mongoose');

const HomepageWidgetSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['text', 'banner', 'slider', 'horizontal_list', 'vertical_list', 'hyperlink', 'sellers'],
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

const HomepageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Homepage title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    scope: {
      type: String,
      required: true,
      enum: ['global', 'state', 'district'],
      default: 'global',
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    district: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'denied'],
      default: 'pending',
      index: true,
    },
    reviewNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    creatorRole: {
      type: String,
      trim: true,
      default: '',
    },
    draftWidgets: {
      type: [HomepageWidgetSchema],
      default: [],
    },
    publishedWidgets: {
      type: [HomepageWidgetSchema],
      default: [],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    dynamicBackground: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'homepages',
  }
);

HomepageSchema.index({ scope: 1, state: 1, district: 1 });
HomepageSchema.index({ createdBy: 1, updatedAt: -1 });
HomepageSchema.index({ status: 1, updatedAt: -1 });
HomepageSchema.index({ isActive: 1, publishedAt: -1, scope: 1, state: 1, district: 1 });

module.exports = mongoose.model('Homepage', HomepageSchema);
