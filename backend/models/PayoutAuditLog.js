const mongoose = require('mongoose');

/**
 * Append-only audit trail for the partner payout lifecycle.
 *
 * Every significant event (entry created, order delivered, eligibility sweep,
 * mark-paid, cancellation, return adjustment, delivery partner reassignment)
 * writes one immutable document here. The same events are also appended to the
 * per-entry `PaymentEntry.history` array for a self-contained detail view.
 *
 * This collection is the source of truth for compliance reporting and can be
 * aggregated to plot payout trends over time.
 */
const PayoutAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    message: { type: String, trim: true, default: '' },
    entryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentEntry',
      default: null,
      index: true,
    },
    entryType: { type: String, trim: true, default: '' },
    payeeRole: { type: String, trim: true, default: '', index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    amount: { type: Number, default: 0 },
    status: { type: String, trim: true, default: '' },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: { type: String, trim: true, default: 'system' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

PayoutAuditLogSchema.index({ createdAt: -1 });
PayoutAuditLogSchema.index({ payeeRole: 1, createdAt: -1 });
PayoutAuditLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('PayoutAuditLog', PayoutAuditLogSchema);
