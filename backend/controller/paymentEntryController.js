const mongoose = require('mongoose');
const PaymentEntry = require('../models/PaymentEntry');
const Order = require('../models/Order');
const { sendNotification } = require('../utils/notificationService');
const { createPaymentRecord } = require('../utils/paymentRecordService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/payments
 * Admin / Super Admin only: paginated To Pay / To Receive entries with server-side search & filters.
 */
exports.getPaymentEntries = async (req, res) => {
  try {
    const direction = req.query.direction === 'to_receive' ? 'to_receive' : 'to_pay';
    const status = String(req.query.status || 'all').trim().toLowerCase();
    const paymentMethod = String(req.query.paymentMethod || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));

    const conditions = [{ direction }];
    if (status && status !== 'all' && ['pending', 'paid'].includes(status)) {
      conditions.push({ status });
    }
    if (paymentMethod && paymentMethod !== 'all') {
      conditions.push({ paymentMethod });
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { orderNumber: rx },
          { userName: rx },
          { userEmail: rx },
          { userMobile: rx },
          { reason: rx },
          { note: rx },
        ],
      });
    }

    const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

    const [items, total, totalsAgg] = await Promise.all([
      PaymentEntry.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PaymentEntry.countDocuments(filter),
      PaymentEntry.aggregate([
        { $match: { direction } },
        { $group: { _id: '$status', sum: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
    ]);

    const summary = { pendingTotal: 0, pendingCount: 0, paidTotal: 0, paidCount: 0 };
    for (const row of totalsAgg) {
      if (row._id === 'pending') {
        summary.pendingTotal = Math.round(row.sum * 100) / 100;
        summary.pendingCount = row.count;
      } else if (row._id === 'paid') {
        summary.paidTotal = Math.round(row.sum * 100) / 100;
        summary.paidCount = row.count;
      }
    }

    return res.status(200).json({
      status: 'success',
      data: items,
      summary,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getPaymentEntries Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payment entries.' });
  }
};

/**
 * PATCH /api/payments/:id/mark-paid
 * Admin / Super Admin only: marks an entry as paid (and updates linked order paymentStatus to refunded for to_pay).
 */
exports.markEntryPaid = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment entry ID.' });
    }

    const entry = await PaymentEntry.findById(id);
    if (!entry) {
      return res.status(404).json({ status: 'error', message: 'Payment entry not found.' });
    }

    if (entry.status === 'paid') {
      return res.status(200).json({ status: 'success', message: 'Already marked as paid.', data: entry });
    }

    const note = String(req.body?.note || '').trim();
    entry.status = 'paid';
    entry.paidAt = new Date();
    entry.paidBy = req.user._id;
    if (note) entry.note = note;
    await entry.save();

    if (entry.direction === 'to_pay' && entry.orderId) {
      await Order.updateOne(
        { _id: entry.orderId, paymentStatus: 'paid' },
        { $set: { paymentStatus: 'refunded' } }
      );
    }

    // Passbook: the refund/payout physically left the business (bank / UPI / cash).
    await createPaymentRecord({
      entryDate: entry.paidAt || new Date(),
      direction: entry.direction === 'to_pay' ? 'debit' : 'credit',
      settlement: 'external',
      channel: entry.paymentMethod || 'bank',
      purpose: 'refund',
      source: 'order',
      amount: entry.amount,
      referenceType: 'PaymentEntry',
      referenceId: entry._id,
      orderId: entry.orderId || null,
      orderNumber: entry.orderNumber || '',
      userId: entry.userId || null,
      userName: entry.userName || '',
      userEmail: entry.userEmail || '',
      userMobile: entry.userMobile || '',
      description:
        entry.direction === 'to_pay'
          ? `Refund paid out${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`
          : `Payment received${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`,
      note: entry.note || '',
      dedupeKey: `payment-entry:${entry._id}`,
      createdBy: req.user._id,
    });

    if (entry.userId && entry.direction === 'to_pay') {
      await sendNotification({
        recipients: [entry.userId],
        actorId: req.user._id,
        type: 'payment_refunded',
        title: `Refund Paid: ₹${entry.amount}`,
        message: `Your refund of ₹${entry.amount}${entry.orderNumber ? ` for Order ${entry.orderNumber}` : ''} has been marked paid by admin.`,
        entityType: 'Order',
        entityId: entry.orderId || entry._id,
        actionUrl: '#orders',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Payment entry marked as paid.',
      data: entry,
    });
  } catch (error) {
    console.error('markEntryPaid Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to mark payment entry as paid.' });
  }
};

/**
 * DELETE /api/payments/:id
 * Admin / Super Admin only: deletes a payment entry.
 */
exports.deletePaymentEntry = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment entry ID.' });
    }

    const deleted = await PaymentEntry.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Payment entry not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Payment entry deleted.',
    });
  } catch (error) {
    console.error('deletePaymentEntry Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete payment entry.' });
  }
};
