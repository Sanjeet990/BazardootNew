const PaymentRecord = require('../models/PaymentRecord');

const round2 = (value) => Math.round(Number(value || 0) * 100) / 100;

const MANUAL_PURPOSES = [
  'manual',
  'adjustment',
  'expense',
  'vendor_payout',
  'commission',
  'refund',
  'order_payment',
  'wallet_topup',
  'other',
];

/**
 * Creates a passbook line. Idempotent when `dedupeKey` is supplied, so order /
 * wallet hooks can safely run on retries and concurrent verifications.
 * Never throws: a ledger hiccup must not break the primary money flow.
 */
async function createPaymentRecord(payload = {}) {
  try {
    const amount = round2(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const doc = {
      entryDate: payload.entryDate ? new Date(payload.entryDate) : new Date(),
      direction: payload.direction === 'debit' ? 'debit' : 'credit',
      settlement: payload.settlement === 'wallet' ? 'wallet' : 'external',
      channel: String(payload.channel || '').trim().toLowerCase(),
      purpose: String(payload.purpose || 'manual').trim().toLowerCase(),
      source: ['order', 'wallet', 'manual', 'system'].includes(payload.source)
        ? payload.source
        : 'manual',
      amount,
      referenceType: payload.referenceType || '',
      referenceId: payload.referenceId || null,
      orderId: payload.orderId || null,
      orderNumber: payload.orderNumber || '',
      userId: payload.userId || null,
      userName: payload.userName || '',
      userEmail: payload.userEmail || '',
      userMobile: payload.userMobile || '',
      description: payload.description || '',
      note: payload.note || '',
      createdBy: payload.createdBy || null,
      updatedBy: payload.updatedBy || null,
    };

    if (payload.dedupeKey) {
      doc.dedupeKey = String(payload.dedupeKey);
      return await PaymentRecord.findOneAndUpdate(
        { dedupeKey: doc.dedupeKey },
        { $setOnInsert: doc },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();
    }

    return await PaymentRecord.create(doc);
  } catch (error) {
    // Duplicate key => another worker already posted the same line.
    if (error?.code !== 11000) {
      console.error('createPaymentRecord Error:', error.message);
    }
    return null;
  }
}

module.exports = { createPaymentRecord, round2, MANUAL_PURPOSES };
