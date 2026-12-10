const mongoose = require('mongoose');

const WalletTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['credit', 'debit'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    balanceAfter: {
      type: Number,
      default: 0,
      min: 0,
    },
    purpose: {
      type: String,
      enum: ['topup', 'order_payment', 'order_refund', 'admin_adjustment'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    paymentGatewayOrderId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    paymentSessionId: {
      type: String,
      trim: true,
      default: '',
    },
    paymentDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WalletTransaction', WalletTransactionSchema);
