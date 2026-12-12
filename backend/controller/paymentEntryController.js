const mongoose = require('mongoose');
const PaymentEntry = require('../models/PaymentEntry');
const Order = require('../models/Order');
const { sendNotification } = require('../utils/notificationService');
const { createPaymentRecord } = require('../utils/paymentRecordService');
const { markPartnerPayoutPaid } = require('../utils/payoutService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getActiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  if (roles.includes('super_admin')) return 'super_admin';
  return roles[0] || '';
}

const PARTNER_VIEWER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

/**
 * GET /api/payments
 * Admin / Super Admin / Technical Support Manager:
 * paginated To Pay / To Receive entries with server-side search & filters.
 * To Pay merges legacy customer refunds (pending) with eligible partner
 * payouts (processing) so admins settle everything from one queue.
 */
exports.getPaymentEntries = async (req, res) => {
  try {
    const viewerRole = getActiveRole(req);
    const isLimitedViewer = !['super_admin', 'admin'].includes(viewerRole);

    const direction = req.query.direction === 'to_receive' ? 'to_receive' : 'to_pay';
    const status = String(req.query.status || 'all').trim().toLowerCase();
    const paymentMethod = String(req.query.paymentMethod || '').trim().toLowerCase();
    const payeeRole = String(req.query.payeeRole || '').trim().toLowerCase();
    const entryType = String(req.query.entryType || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));

    const conditions = [{ direction }];

    // Technical Support Managers only see partner payout entries.
    if (isLimitedViewer) {
      conditions.push({ entryType: 'partner_payout' });
    }

    if (status && status !== 'all') {
      conditions.push({ status });
    } else if (direction === 'to_pay') {
      // Default actionable queue: pending refunds + processing partner payouts.
      conditions.push({
        $or: [
          { entryType: 'refund', status: 'pending' },
          { entryType: 'partner_payout', status: 'processing' },
        ],
      });
    } else {
      conditions.push({ status: { $in: ['pending', 'processing', 'paid'] } });
    }

    if (paymentMethod && paymentMethod !== 'all') {
      conditions.push({ paymentMethod });
    }
    if (payeeRole && ['customer', 'seller', 'franchise', 'delivery_partner'].includes(payeeRole)) {
      conditions.push({ payeeRole });
    }
    if (entryType && ['refund', 'partner_payout'].includes(entryType)) {
      conditions.push({ entryType });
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
          { referenceNumber: rx },
          { payeeRole: rx },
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
        { $match: filter },
        {
          $group: {
            _id: { status: '$status', entryType: '$entryType', payeeRole: '$payeeRole' },
            sum: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const summary = {
      pendingTotal: 0,
      pendingCount: 0,
      processingTotal: 0,
      processingCount: 0,
      inProgressTotal: 0,
      inProgressCount: 0,
      paidTotal: 0,
      paidCount: 0,
      cancelledTotal: 0,
      cancelledCount: 0,
    };

    for (const row of totalsAgg) {
      const { status: rowStatus, entryType: rowType } = row._id || {};
      if (isLimitedViewer && rowType !== 'partner_payout') continue;
      const sum = Math.round(Number(row.sum || 0) * 100) / 100;
      if (rowStatus === 'pending') {
        summary.pendingTotal = Math.round((summary.pendingTotal + sum) * 100) / 100;
        summary.pendingCount += row.count;
      } else if (rowStatus === 'processing') {
        summary.processingTotal = Math.round((summary.processingTotal + sum) * 100) / 100;
        summary.processingCount += row.count;
      } else if (rowStatus === 'in_progress') {
        summary.inProgressTotal = Math.round((summary.inProgressTotal + sum) * 100) / 100;
        summary.inProgressCount += row.count;
      } else if (rowStatus === 'paid') {
        summary.paidTotal = Math.round((summary.paidTotal + sum) * 100) / 100;
        summary.paidCount += row.count;
      } else if (rowStatus === 'cancelled') {
        summary.cancelledTotal = Math.round((summary.cancelledTotal + sum) * 100) / 100;
        summary.cancelledCount += row.count;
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
 * Admin / Super Admin can settle refunds and partner payouts.
 * Technical Support Managers can settle partner payouts only.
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

    const viewerRole = getActiveRole(req);
    const isLimitedViewer = !['super_admin', 'admin'].includes(viewerRole);
    if (isLimitedViewer && entry.entryType !== 'partner_payout') {
      return res.status(403).json({
        status: 'error',
        message: 'Technical Support can only settle partner payouts.',
      });
    }
    if (['cancelled'].includes(entry.status)) {
      return res.status(400).json({ status: 'error', message: 'Cancelled entries cannot be marked paid.' });
    }

    if (entry.status === 'paid') {
      return res.status(200).json({ status: 'success', message: 'Already marked as paid.', data: entry });
    }

    if (entry.entryType === 'partner_payout') {
      const referenceNumber = String(req.body?.referenceNumber || '').trim();
      if (!referenceNumber) {
        return res.status(400).json({
          status: 'error',
          message: 'A payment reference number is required to settle a partner payout.',
        });
      }
      const note = String(req.body?.note || '').trim();
      const channel = String(req.body?.channel || 'bank').trim().toLowerCase() || 'bank';
      const updated = await markPartnerPayoutPaid({
        entry,
        referenceNumber,
        note,
        channel,
        actor: { _id: req.user._id, activeRole: viewerRole },
      });
      return res.status(200).json({
        status: 'success',
        message: 'Payout marked as paid.',
        data: updated,
      });
    }

    const note = String(req.body?.note || '').trim();
    const referenceNumber = String(req.body?.referenceNumber || '').trim();
    entry.status = 'paid';
    entry.paidAt = new Date();
    entry.paidBy = req.user._id;
    if (note) entry.note = note;
    if (referenceNumber) entry.referenceNumber = referenceNumber;
    entry.history.push({
      status: 'paid',
      note: note || `Refund marked paid${referenceNumber ? ` (Ref: ${referenceNumber})` : ''}`,
      amount: entry.amount,
      actorId: req.user._id,
      actorRole: viewerRole,
      at: new Date(),
    });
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
      note: entry.referenceNumber ? `Ref: ${entry.referenceNumber}` : note || '',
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
 * Super Admin / Admin only: deletes a payment entry.
 */
exports.deletePaymentEntry = async (req, res) => {
  try {
    const viewerRole = getActiveRole(req);
    if (!['super_admin', 'admin'].includes(viewerRole)) {
      return res.status(403).json({
        status: 'error',
        message: 'Only Super Admin / Admin can delete payment entries.',
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payment entry ID.' });
    }

    const entry = await PaymentEntry.findById(id);
    if (!entry) {
      return res.status(404).json({ status: 'error', message: 'Payment entry not found.' });
    }
    if (entry.status === 'paid') {
      return res.status(400).json({
        status: 'error',
        message: 'Paid entries are part of the audit trail and cannot be deleted.',
      });
    }

    await entry.deleteOne();

    return res.status(200).json({
      status: 'success',
      message: 'Payment entry deleted.',
    });
  } catch (error) {
    console.error('deletePaymentEntry Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete payment entry.' });
  }
};

exports.PARTNER_VIEWER_ROLES = PARTNER_VIEWER_ROLES;
