const mongoose = require('mongoose');

const ReturnItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true },
    variantId: { type: String, default: null },
    variantName: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    returnWindowDays: { type: Number, default: 7, min: 0 },
  },
  { _id: false }
);

const OrderReturnSchema = new mongoose.Schema(
  {
    returnNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true, trim: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerName: { type: String, trim: true, default: '' },
    sellerState: { type: String, trim: true, default: '' },
    sellerDistrict: { type: String, trim: true, default: '' },
    franchiseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    items: { type: [ReturnItemSchema], required: true },
    returnType: {
      type: String,
      enum: ['refund', 'replacement'],
      default: 'refund',
    },
    reason: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    refundAmount: { type: Number, default: 0, min: 0 },
    pickupAddress: {
      fullName: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      addressLine1: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      district: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'picked_up', 'received', 'refunded', 'replaced'],
      default: 'requested',
      index: true,
    },
    stockRestored: { type: Boolean, default: false },
    statusHistory: [
      {
        _id: false,
        status: { type: String, required: true, trim: true },
        note: { type: String, trim: true, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        updatedByRole: { type: String, trim: true, default: '' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('OrderReturn', OrderReturnSchema);
