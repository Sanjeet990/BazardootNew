const mongoose = require('mongoose');

const PaymentEntrySchema = new mongoose.Schema(
  {
    direction: {
      type: String,
      enum: ['to_pay', 'to_receive'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'paid'],
      default: 'pending',
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    orderNumber: {
      type: String,
      trim: true,
      default: '',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userName: { type: String, trim: true, default: '' },
    userEmail: { type: String, trim: true, lowercase: true, default: '' },
    userMobile: { type: String, trim: true, default: '' },
    paymentMethod: { type: String, trim: true, lowercase: true, default: '' },
    reason: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: null },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PaymentEntry', PaymentEntrySchema);
