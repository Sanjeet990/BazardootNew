const mongoose = require('mongoose');

const CouponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    discountType: {
      type: String,
      enum: ['flat', 'percent'],
      default: 'flat',
    },
    discountValue: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [0, 'Discount value must be greater than 0'],
    },
    minOrderAmount: {
      type: Number,
      default: 0,
    },
    maxOrderAmount: {
      type: Number,
      default: 0,
    },
    validFrom: {
      type: Date,
      required: [true, 'Coupon valid from date is required'],
    },
    validTo: {
      type: Date,
      required: [true, 'Coupon valid to date is required'],
    },
    userScope: {
      type: String,
      enum: ['all', 'specific'],
      default: 'all',
    },
    specificUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    productScope: {
      type: String,
      enum: ['all', 'specific'],
      default: 'all',
    },
    productIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        default: [],
      },
    ],
    categoryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        default: [],
      },
    ],
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sellerName: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Coupon', CouponSchema);
