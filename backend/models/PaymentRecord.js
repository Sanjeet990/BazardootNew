const mongoose = require('mongoose');

/**
 * PaymentRecord (Passbook) — a single Cr / Dr line of the platform ledger.
 *
 * direction:
 *   - credit (Cr): money came in to the platform (order payment, wallet top-up)
 *   - debit  (Dr): money went out of the platform (refund / payout)
 *
 * settlement:
 *   - external: real money moved through a bank / gateway / cash drawer
 *   - wallet:   internal wallet movement only. The money never left the
 *               business — e.g. a refund credited straight into the customer's
 *               Bazardoot Wallet increases a liability instead of a cash
 *               outflow. These lines are shown as Dr but are excluded from the
 *               "cash out" totals so the passbook stays accurate.
 *
 * source tells where the line came from (auto-posted order/wallet event or a
 * manual admin entry). dedupeKey makes auto-posting idempotent (retries, double
 * clicks, concurrent verifications) — manual entries leave it undefined.
 */
const PaymentRecordSchema = new mongoose.Schema(
  {
    entryDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    direction: {
      type: String,
      enum: ['credit', 'debit'],
      required: true,
      index: true,
    },
    settlement: {
      type: String,
      enum: ['external', 'wallet'],
      default: 'external',
      index: true,
    },
    channel: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    purpose: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'manual',
      index: true,
    },
    source: {
      type: String,
      enum: ['order', 'wallet', 'manual', 'system'],
      default: 'manual',
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceType: { type: String, trim: true, default: '' },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    orderNumber: { type: String, trim: true, default: '' },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userName: { type: String, trim: true, default: '' },
    userEmail: { type: String, trim: true, lowercase: true, default: '' },
    userMobile: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    dedupeKey: { type: String, trim: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

PaymentRecordSchema.index({ entryDate: -1, createdAt: -1 });
PaymentRecordSchema.index({ direction: 1, entryDate: -1 });
PaymentRecordSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('PaymentRecord', PaymentRecordSchema);
