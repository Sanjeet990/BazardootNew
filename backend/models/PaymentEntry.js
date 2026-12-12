const mongoose = require('mongoose');

const PaymentEntrySchema = new mongoose.Schema(
  {
    // refund  -> customer refund (existing To Pay / To Receive behaviour)
    // partner_payout -> seller / franchise / delivery partner payout
    entryType: {
      type: String,
      enum: ['refund', 'partner_payout'],
      default: 'refund',
      index: true,
    },
    // Who this entry belongs to. Refunds always belong to the customer.
    payeeRole: {
      type: String,
      enum: ['customer', 'seller', 'franchise', 'delivery_partner'],
      default: 'customer',
      index: true,
    },
    direction: {
      type: String,
      enum: ['to_pay', 'to_receive'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      // in_progress -> order created / not yet eligible
      // processing  -> eligible for payout and visible in Admin To Pay
      // pending     -> legacy refund awaiting admin action
      enum: ['in_progress', 'processing', 'pending', 'paid', 'cancelled'],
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
    referenceNumber: { type: String, trim: true, default: '' },
    eligibleAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Snapshot of the full money split (sale, GST, commission, shipping, net).
    breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Return ids already applied to this payout (idempotency for adjustments).
    processedReturnIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'OrderReturn',
      },
    ],
    // Immutable lifecycle trail for this payout entry.
    history: [
      {
        _id: false,
        status: { type: String, required: true, trim: true },
        note: { type: String, trim: true, default: '' },
        amount: { type: Number, default: null },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        actorRole: { type: String, trim: true, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
    // Idempotency key so concurrent workers never create duplicate payouts.
    dedupeKey: { type: String, trim: true },
  },
  { timestamps: true }
);

PaymentEntrySchema.index({ direction: 1, status: 1, createdAt: -1 });
PaymentEntrySchema.index({ payeeRole: 1, userId: 1, status: 1, createdAt: -1 });
PaymentEntrySchema.index({ entryType: 1, status: 1 });
PaymentEntrySchema.index({ orderId: 1, payeeRole: 1 });
PaymentEntrySchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('PaymentEntry', PaymentEntrySchema);
