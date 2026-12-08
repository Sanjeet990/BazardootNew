const mongoose = require('mongoose');

const HeaderMenuItemSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: [true, 'Menu link label is required'],
      trim: true,
      maxlength: 80,
    },
    type: {
      type: String,
      enum: ['internal', 'page', 'custom'],
      default: 'internal',
    },
    target: {
      type: String,
      required: [true, 'Menu link target/href is required'],
      trim: true,
      maxlength: 500,
    },
    openInNewTab: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const HeaderMenuSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Header menu title is required'],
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
    draftItems: {
      type: [HeaderMenuItemSchema],
      default: [],
    },
    publishedItems: {
      type: [HeaderMenuItemSchema],
      default: [],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'header_menus',
  }
);

HeaderMenuSchema.index({ scope: 1, state: 1, district: 1 });
HeaderMenuSchema.index({ createdBy: 1, updatedAt: -1 });
HeaderMenuSchema.index({ status: 1, updatedAt: -1 });
HeaderMenuSchema.index({ isActive: 1, publishedAt: -1, scope: 1, state: 1, district: 1 });

module.exports = mongoose.model('HeaderMenu', HeaderMenuSchema);
