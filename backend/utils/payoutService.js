const PaymentEntry = require('../models/PaymentEntry');
const PayoutAuditLog = require('../models/PayoutAuditLog');
const Order = require('../models/Order');
const Commission = require('../models/Commission');
const User = require('../models/User');
const { createPaymentRecord } = require('./paymentRecordService');
const { sendNotification } = require('./notificationService');

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PAYOUT_ROLES = ['seller', 'franchise', 'delivery_partner'];
const ACTIVE_PAYOUT_STATUSES = ['in_progress', 'processing'];

const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

function toId(value) {
  if (!value) return '';
  return String(value._id || value);
}

/**
 * Immutable, best-effort audit log. Never breaks a money flow.
 */
async function audit(payload = {}) {
  try {
    await PayoutAuditLog.create({
      action: payload.action || 'event',
      message: payload.message || '',
      entryId: payload.entryId || null,
      entryType: payload.entryType || 'partner_payout',
      payeeRole: payload.payeeRole || '',
      userId: payload.userId || null,
      orderId: payload.orderId || null,
      orderNumber: payload.orderNumber || '',
      amount: round2(payload.amount),
      status: payload.status || '',
      actorId: payload.actorId || null,
      actorRole: payload.actorRole || 'system',
      metadata: payload.metadata || {},
    });
  } catch (error) {
    console.error('PayoutAuditLog Error:', error.message);
  }
}

async function getCommissionConfigMap() {
  const configs = await Commission.find({ isActive: true }).lean();
  const map = {};
  for (const config of configs) {
    if (PAYOUT_ROLES.includes(config.role)) map[config.role] = config;
  }
  return map;
}

/**
 * Calculates a commission line for a partner.
 * `percent` -> percentage of the order's net goods value.
 * `flat`    -> fixed rupees per order.
 */
function calcCommission(config, base) {
  const normalizedBase = round2(Math.max(0, Number(base) || 0));
  if (!config) {
    return { role: '', type: 'none', value: 0, rate: 0, base: normalizedBase, amount: 0 };
  }
  const value = Math.max(0, Number(config.amount) || 0);
  const isPercent = config.commissionType === 'percent';
  const amount = isPercent
    ? round2((normalizedBase * value) / 100)
    : round2(value);
  return {
    role: config.role,
    type: isPercent ? 'percent' : 'flat',
    value,
    rate: isPercent ? value : 0,
    base: normalizedBase,
    amount,
  };
}

/**
 * Builds the complete, durable money split for one order.
 *
 * Seller:
 *   netGoods       = itemsSubtotal - couponDiscount
 *   commission     = seller commission charged by the platform
 *   shippingShare  = seller's configured shipping contribution
 *   netPayable     = netGoods - commission - shippingShare
 *   GST is included in netGoods (the seller collects and remits it) and is
 *   surfaced separately for the payout breakout.
 *
 * Franchise / delivery partner:
 *   commission paid by the platform on the same net goods value.
 *
 * Platform:
 *   sellerCommission - franchiseCommission - deliveryCommission
 */
function computeOrderPayoutBreakdowns(order, commissionMap = {}) {
  const goodsGross = round2(order.itemsSubtotal);
  const couponDiscount = round2(order.couponDiscount);
  const netGoods = round2(Math.max(0, goodsGross - couponDiscount));
  const gstAmount = round2(order.gstTotal);
  const taxableValue = round2(Math.max(0, netGoods - gstAmount));
  const totalShippingCharge = round2(order.totalShippingCharge);
  const sellerShippingContribution = round2(order.sellerShippingContribution);
  const customerShippingPayable = round2(order.customerShippingPayable);

  const sellerCommission = calcCommission(commissionMap.seller, netGoods);
  const franchiseCommission = calcCommission(commissionMap.franchise, netGoods);
  const deliveryCommission = calcCommission(commissionMap.delivery_partner, netGoods);

  const sellerNetPayable = round2(
    Math.max(0, netGoods - sellerCommission.amount - sellerShippingContribution)
  );
  const platformNet = round2(
    sellerCommission.amount - franchiseCommission.amount - deliveryCommission.amount
  );

  const common = {
    goodsGross,
    offerDiscountTotal: round2(order.offerDiscountTotal),
    couponDiscount,
    netGoods,
    gstAmount,
    taxableValue,
    totalShippingCharge,
    sellerShippingContribution,
    customerShippingPayable,
    taxType: order.taxType || '',
    cgstTotal: round2(order.cgstTotal),
    sgstTotal: round2(order.sgstTotal),
    igstTotal: round2(order.igstTotal),
    platform: {
      sellerCommission: sellerCommission.amount,
      franchiseCommission: franchiseCommission.amount,
      deliveryCommission: deliveryCommission.amount,
      platformNet,
    },
  };

  return {
    base: common,
    seller: {
      ...common,
      commission: sellerCommission,
      netPayable: sellerNetPayable,
      shippingDeduction: sellerShippingContribution,
      gstNote: 'GST is collected and remitted by the seller.',
    },
    franchise: {
      ...common,
      commission: franchiseCommission,
      netPayable: franchiseCommission.amount,
    },
    delivery_partner: {
      ...common,
      commission: deliveryCommission,
      netPayable: deliveryCommission.amount,
    },
  };
}

/**
 * Delivered + (return window if returnable) + 3 day cooling-off period.
 */
function computePayoutEligibleAt(order) {
  if (!order || !order.deliveredAt) return null;
  const items = Array.isArray(order.items) ? order.items : [];
  const returnableItems = items.filter(
    (item) => item.isReturnable !== false && Number(item.returnWindowDays || 0) > 0
  );
  const maxReturnWindow = returnableItems.length
    ? Math.max(...returnableItems.map((item) => Number(item.returnWindowDays) || 0))
    : 0;
  const totalDays = maxReturnWindow + 3;
  return new Date(new Date(order.deliveredAt).getTime() + totalDays * MS_PER_DAY);
}

async function loadParticipantContacts(order) {
  const ids = [order.sellerId, order.franchiseId, order.deliveryPartnerId].filter(Boolean);
  if (ids.length === 0) return new Map();
  const users = await User.find({ _id: { $in: ids } })
    .select('name email mobile')
    .lean();
  return new Map(users.map((user) => [toId(user._id), user]));
}

function resolvePayee(order, role, contacts) {
  if (role === 'seller') {
    const user = contacts.get(toId(order.sellerId));
    return {
      userId: order.sellerId,
      userName: order.sellerName || user?.name || '',
      userEmail: user?.email || '',
      userMobile: user?.mobile || '',
    };
  }
  if (role === 'franchise') {
    const user = contacts.get(toId(order.franchiseId));
    return {
      userId: order.franchiseId,
      userName: order.franchiseName || user?.name || '',
      userEmail: user?.email || '',
      userMobile: user?.mobile || '',
    };
  }
  const user = contacts.get(toId(order.deliveryPartnerId));
  return {
    userId: order.deliveryPartnerId,
    userName: order.deliveryPartnerName || user?.name || '',
    userEmail: user?.email || '',
    userMobile: user?.mobile || '',
  };
}

function roleIsApplicable(order, role) {
  if (role === 'seller') return Boolean(order.sellerId);
  if (role === 'franchise') return Boolean(order.franchiseId);
  if (role === 'delivery_partner') return Boolean(order.deliveryPartnerId);
  return false;
}

async function notifyPayoutAdmins(payload) {
  try {
    const users = await User.find({
      roles: { $in: ['super_admin', 'admin', 'customer_support_manager'] },
      isActive: true,
    })
      .select('_id')
      .lean();
    if (users.length === 0) return;
    await sendNotification({
      ...payload,
      recipients: users.map((user) => user._id),
    });
  } catch (error) {
    console.error('notifyPayoutAdmins Error:', error.message);
  }
}

/**
 * Idempotently creates one payout entry per applicable partner for an order.
 * Safe to call multiple times and from multiple cluster workers.
 */
async function ensurePayoutEntriesForOrder(order, options = {}) {
  if (!order) return { created: 0, entries: [] };
  if (['cancelled', 'rejected', 'failed'].includes(order.orderStatus)) {
    return { created: 0, entries: [] };
  }

  const commissionMap = options.commissionMap || (await getCommissionConfigMap());
  const breakdowns = computeOrderPayoutBreakdowns(order, commissionMap);
  const contacts = await loadParticipantContacts(order);
  const eligibleAt = order.payoutEligibleAt || computePayoutEligibleAt(order);
  const actorId = options.actorId || null;
  const actorRole = options.actorRole || 'system';

  const roles = PAYOUT_ROLES.filter((role) => roleIsApplicable(order, role));
  const createdEntries = [];

  for (const role of roles) {
    const payee = resolvePayee(order, role, contacts);
    if (!payee.userId) continue;

    const breakdown = breakdowns[role];
    const amount = round2(breakdown.netPayable);
    const dedupeKey = `partner-payout:${order._id}:${role}`;

    const payload = {
      entryType: 'partner_payout',
      payeeRole: role,
      direction: 'to_pay',
      status: 'in_progress',
      amount,
      orderId: order._id,
      orderNumber: order.orderNumber,
      userId: payee.userId,
      userName: payee.userName,
      userEmail: payee.userEmail,
      userMobile: payee.userMobile,
      paymentMethod: '',
      reason: `Payout for order ${order.orderNumber}`,
      note: '',
      eligibleAt: eligibleAt || null,
      breakdown,
      createdBy: actorId,
      dedupeKey,
      history: [
        {
          status: 'in_progress',
          note: `Payout created for ${order.orderNumber}. Awaiting delivery / return-window completion.`,
          amount,
          actorId,
          actorRole,
          at: new Date(),
        },
      ],
    };

    const result = await PaymentEntry.updateOne(
      { dedupeKey },
      { $setOnInsert: payload },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      const entry = await PaymentEntry.findOne({ dedupeKey }).lean();
      createdEntries.push(entry);
      await audit({
        action: 'entry_created',
        message: `${role} payout created for ${order.orderNumber}`,
        entryId: entry?._id,
        payeeRole: role,
        userId: payee.userId,
        orderId: order._id,
        orderNumber: order.orderNumber,
        amount,
        status: 'in_progress',
        actorId,
        actorRole,
      });
      await sendNotification({
        recipients: [payee.userId],
        actorId,
        type: 'payout_in_progress',
        title: `Payout Added: ${order.orderNumber}`,
        message: `A payout of ₹${amount.toFixed(2)} for Order ${order.orderNumber} is now In Progress in My Payments.`,
        entityType: 'PaymentEntry',
        entityId: entry?._id,
        actionUrl: '#dashboard/my_payments',
      });
    }
  }

  return { created: createdEntries.length, entries: createdEntries };
}

/**
 * Admin action: release payouts immediately (bypasses return window + cooling-off).
 * This also closes the return window for the customer.
 */
async function releaseOrderPayoutsEarly(order, options = {}) {
  if (!order) return { released: 0, skipped: true, reason: 'missing_order' };
  if (order.orderStatus !== 'delivered') {
    return { released: 0, skipped: true, reason: 'not_delivered' };
  }

  const actorId = options.actorId || null;
  const actorRole = options.actorRole || 'admin';
  const now = new Date();
  const alreadyEarly = Boolean(order.payoutReleasedEarlyAt);

  // Mark eligible now so newly created/updated entries don't keep a future date.
  if (!order.payoutEligibleAt || new Date(order.payoutEligibleAt).getTime() > now.getTime()) {
    order.payoutEligibleAt = now;
  }

  // Ensure payout envelopes exist (historical / edge cases).
  await ensurePayoutEntriesForOrder(order, { actorId, actorRole });
  // Backfill eligibleAt on any still-in-progress entries for this order.
  await PaymentEntry.updateMany(
    { orderId: order._id, entryType: 'partner_payout', status: 'in_progress' },
    { $set: { eligibleAt: now } }
  );

  const release = await releaseOrderPayouts(order, {
    actorId,
    actorRole,
    trigger: 'admin_early_release',
    note: 'Released early by admin. Return window closed for this order.',
  });

  order.payoutReleasedEarlyAt = order.payoutReleasedEarlyAt || now;
  order.payoutReleasedEarlyBy = order.payoutReleasedEarlyBy || actorId;
  order.payoutsReleasedAt = order.payoutsReleasedAt || now;
  await order.save();

  await audit({
    action: 'payout_released_early',
    message: `Payouts for ${order.orderNumber} released early by admin (${actorRole}). Return window closed.`,
    orderId: order._id,
    orderNumber: order.orderNumber,
    actorId,
    actorRole,
    status: 'processing',
    metadata: {
      released: release.released,
      alreadyEarly,
      payoutReleasedEarlyAt: order.payoutReleasedEarlyAt,
    },
  });

  // Notify customer that returns are no longer possible (only on first early release).
  if (!alreadyEarly && order.userId) {
    await sendNotification({
      recipients: [order.userId],
      actorId,
      type: 'order_payout_released_early',
      title: `Return window closed: ${order.orderNumber}`,
      message: `The payout for your order ${order.orderNumber} was released early by admin. This order is no longer eligible for return.`,
      entityType: 'Order',
      entityId: order._id,
      actionUrl: '#orders',
    });
  }

  return {
    released: release.released,
    alreadyEarly,
    payoutReleasedEarlyAt: order.payoutReleasedEarlyAt,
  };
}

/**
 * Marks every in-progress payout of an order as processing (visible to Admin
 * To Pay) and notifies the partners. Idempotent.
 */
async function releaseOrderPayouts(order, options = {}) {
  if (!order) return { released: 0, entries: [] };
  const now = new Date();
  const actorId = options.actorId || null;
  const actorRole = options.actorRole || 'system';

  const entries = await PaymentEntry.find({
    orderId: order._id,
    entryType: 'partner_payout',
    status: 'in_progress',
  });

  const releasedEntries = [];
  for (const entry of entries) {
    entry.status = 'processing';
    entry.eligibleAt = entry.eligibleAt || order.payoutEligibleAt || now;
    entry.history.push({
      status: 'processing',
      note: options.note || 'Return window closed and cooling-off period completed. Eligible for payout.',
      amount: entry.amount,
      actorId,
      actorRole,
      at: now,
    });
    await entry.save();
    releasedEntries.push(entry);

    await audit({
      action: 'payout_released',
      message: `${entry.payeeRole} payout released to Admin To Pay for ${order.orderNumber}`,
      entryId: entry._id,
      payeeRole: entry.payeeRole,
      userId: entry.userId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: entry.amount,
      status: 'processing',
      actorId,
      actorRole,
      metadata: { trigger: options.trigger || 'scheduler' },
    });

    if (entry.userId) {
      await sendNotification({
        recipients: [entry.userId],
        actorId,
        type: 'payout_processing',
        title: `Payout Processing: ₹${Number(entry.amount || 0).toFixed(2)}`,
        message: `Your payout for Order ${order.orderNumber} is now processing. It will be marked paid after admin settlement.`,
        entityType: 'PaymentEntry',
        entityId: entry._id,
        actionUrl: '#dashboard/my_payments',
      });
    }
  }

  return { released: releasedEntries.length, entries: releasedEntries };
}

/**
 * Cancels all unpaid payouts for an order (cancelled / rejected orders).
 * Nobody earns anything and nobody loses anything.
 */
async function cancelPayoutsForOrder(order, options = {}) {
  if (!order) return { cancelled: 0 };
  const entries = await PaymentEntry.find({
    orderId: order._id,
    entryType: 'partner_payout',
    status: { $in: ACTIVE_PAYOUT_STATUSES },
  });

  let cancelled = 0;
  for (const entry of entries) {
    entry.status = 'cancelled';
    entry.cancelledAt = new Date();
    entry.cancelReason = options.reason || 'Order cancelled';
    entry.history.push({
      status: 'cancelled',
      note: entry.cancelReason,
      amount: entry.amount,
      actorId: options.actorId || null,
      actorRole: options.actorRole || 'system',
      at: new Date(),
    });
    await entry.save();
    cancelled += 1;

    await audit({
      action: 'payout_cancelled',
      message: `${entry.payeeRole} payout cancelled for ${order.orderNumber}: ${entry.cancelReason}`,
      entryId: entry._id,
      payeeRole: entry.payeeRole,
      userId: entry.userId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: entry.amount,
      status: 'cancelled',
      actorId: options.actorId || null,
      actorRole: options.actorRole || 'system',
    });

    if (entry.userId) {
      await sendNotification({
        recipients: [entry.userId],
        actorId: options.actorId || null,
        type: 'payout_cancelled',
        title: `Payout Cancelled: ${order.orderNumber}`,
        message: `The payout for Order ${order.orderNumber} was cancelled because the order was ${order.orderStatus}. Reason: ${entry.cancelReason}`,
        entityType: 'PaymentEntry',
        entityId: entry._id,
        actionUrl: '#dashboard/my_payments',
      });
    }
  }

  return { cancelled };
}

/**
 * Applies a completed return to the seller payout:
 *  - reverses the seller commission on the returned goods,
 *  - deducts the refunded goods value,
 *  - makes the seller bear the FULL shipping charge (once per order) instead
 *    of only their configured contribution.
 *
 * If the payout is already paid, a recovery entry is raised instead so the
 * platform can collect the difference later.
 */
async function adjustSellerPayoutForReturn({ order, ret, actorId = null, actorRole = 'system' }) {
  if (!order || !ret) return { adjusted: false };
  let entry = await PaymentEntry.findOne({
    orderId: order._id,
    entryType: 'partner_payout',
    payeeRole: 'seller',
  });
  if (!entry) {
    // Historical orders (created before the payout feature shipped) may not
    // have an entry yet. Create the envelopes lazily so the return is still
    // reflected in the seller's payout before it is ever released.
    try {
      await ensurePayoutEntriesForOrder(order, { actorId, actorRole });
    } catch (error) {
      console.error('adjustSellerPayoutForReturn ensure error:', error.message);
    }
    entry = await PaymentEntry.findOne({
      orderId: order._id,
      entryType: 'partner_payout',
      payeeRole: 'seller',
    });
  }
  if (!entry) return { adjusted: false };
  if (entry.status === 'cancelled') return { adjusted: false };
  if ((entry.processedReturnIds || []).some((id) => toId(id) === toId(ret._id))) {
    return { adjusted: false, alreadyApplied: true };
  }

  // Entries created by this service store the shared money snapshot directly on
  // `breakdown` (seller/franchise/delivery views each embed the common fields),
  // while older/manual entries may nest it under `breakdown.base`.
  const base = entry.breakdown?.base || entry.breakdown || {};
  const commission = entry.breakdown?.commission || {};
  const netGoods = round2(base.netGoods);
  const returnValue = round2(ret.refundAmount);

  const ratio = netGoods > 0 ? Math.min(1, returnValue / netGoods) : 0;
  const commissionReversal = round2(Number(commission.amount || 0) * ratio);

  const adjustments = entry.breakdown?.adjustments || {};
  const shippingPenaltyApplied = Boolean(adjustments.shippingPenaltyApplied);
  const fullShipping = round2(base.totalShippingCharge);
  const sellerShare = round2(base.sellerShippingContribution);
  const shippingPenalty = shippingPenaltyApplied
    ? 0
    : round2(Math.max(0, fullShipping - sellerShare));

  const deduction = round2(Math.max(0, returnValue - commissionReversal + shippingPenalty));
  const now = new Date();

  entry.processedReturnIds.push(ret._id);
  entry.breakdown = {
    ...entry.breakdown,
    adjustments: {
      ...adjustments,
      shippingPenaltyApplied: shippingPenaltyApplied || shippingPenalty > 0,
      totalRecovered: round2(Number(adjustments.totalRecovered || 0) + deduction),
    },
    returns: [
      ...(Array.isArray(entry.breakdown?.returns) ? entry.breakdown.returns : []),
      {
        returnId: ret._id,
        returnNumber: ret.returnNumber,
        refundAmount: returnValue,
        commissionReversal,
        shippingPenalty,
        deduction,
        appliedAt: now,
      },
    ],
  };

  if (entry.status === 'paid') {
    entry.history.push({
      status: 'paid',
      note: `Recovery of ₹${deduction.toFixed(2)} raised for return ${ret.returnNumber} after payout.`,
      amount: entry.amount,
      actorId,
      actorRole,
      at: now,
    });
    await entry.save();

    const recoveryKey = `payout-recovery:${ret._id}:seller`;
    const recovery = await PaymentEntry.updateOne(
      { dedupeKey: recoveryKey },
      {
        $setOnInsert: {
          entryType: 'partner_payout',
          payeeRole: 'seller',
          direction: 'to_receive',
          status: 'processing',
          amount: deduction,
          orderId: order._id,
          orderNumber: order.orderNumber,
          userId: entry.userId,
          userName: entry.userName,
          userEmail: entry.userEmail,
          userMobile: entry.userMobile,
          reason: `Return ${ret.returnNumber} recovery (already paid payout)`,
          note: `Full shipping + returned goods recovery for ${ret.returnNumber}`,
          breakdown: {
            ...entry.breakdown,
            recovery: {
              returnId: ret._id,
              returnNumber: ret.returnNumber,
              refundAmount: returnValue,
              commissionReversal,
              shippingPenalty,
              deduction,
            },
          },
          createdBy: actorId,
          dedupeKey: recoveryKey,
          history: [
            {
              status: 'processing',
              note: `Recovery raised for return ${ret.returnNumber}`,
              amount: deduction,
              actorId,
              actorRole,
              at: now,
            },
          ],
        },
      },
      { upsert: true }
    );

    await audit({
      action: 'return_recovery',
      message: `Recovery of ₹${deduction.toFixed(2)} raised against seller for return ${ret.returnNumber}`,
      entryId: entry._id,
      payeeRole: 'seller',
      userId: entry.userId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: deduction,
      status: 'processing',
      actorId,
      actorRole,
      metadata: { returnId: ret._id, recoveryUpserted: recovery.upsertedCount },
    });

    if (entry.userId) {
      await sendNotification({
        recipients: [entry.userId],
        actorId,
        type: 'payout_recovery',
        title: `Return Adjustment: ${ret.returnNumber}`,
        message: `A recovery of ₹${deduction.toFixed(2)} was raised for return ${ret.returnNumber} because the payout was already paid.`,
        entityType: 'OrderReturn',
        entityId: ret._id,
        actionUrl: '#dashboard/my_payments',
      });
    }
    return { adjusted: true, recovery: deduction, afterPayout: true };
  }

  const previousAmount = round2(entry.amount);
  entry.amount = round2(Math.max(0, previousAmount - deduction));
  entry.history.push({
    status: entry.status,
    note: `Return ${ret.returnNumber} applied: -₹${deduction.toFixed(2)} (goods ₹${returnValue.toFixed(
      2
    )}, commission reversed ₹${commissionReversal.toFixed(2)}, shipping penalty ₹${shippingPenalty.toFixed(2)}).`,
    amount: entry.amount,
    actorId,
    actorRole,
    at: now,
  });
  await entry.save();

  await audit({
    action: 'return_adjustment',
    message: `Seller payout for ${order.orderNumber} reduced by ₹${deduction.toFixed(2)} for return ${ret.returnNumber}`,
    entryId: entry._id,
    payeeRole: 'seller',
    userId: entry.userId,
    orderId: order._id,
    orderNumber: order.orderNumber,
    amount: entry.amount,
    status: entry.status,
    actorId,
    actorRole,
    metadata: {
      returnId: ret._id,
      previousAmount,
      refundAmount: returnValue,
      commissionReversal,
      shippingPenalty,
    },
  });

  if (entry.userId) {
    await sendNotification({
      recipients: [entry.userId],
      actorId,
      type: 'payout_adjusted',
      title: `Payout Adjusted: ${ret.returnNumber}`,
      message: `Your payout for Order ${order.orderNumber} was reduced by ₹${deduction.toFixed(2)} after return ${ret.returnNumber}.`,
      entityType: 'OrderReturn',
      entityId: ret._id,
      actionUrl: '#dashboard/my_payments',
    });
  }

  return { adjusted: true, deduction, afterPayout: false };
}

/**
 * Marks a payout as paid and posts the external cash-out line in the passbook.
 */
async function markPartnerPayoutPaid({ entry, referenceNumber = '', note = '', channel = 'bank', actor }) {
  if (!entry) return null;
  if (entry.status === 'paid') return entry;

  const actorId = actor?._id || null;
  const actorRole = actor?.activeRole || 'admin';
  // `to_pay` = outgoing payout to a partner, `to_receive` = recovery collected
  // back from a seller after an already-paid payout was hit by a return.
  const isRecovery = entry.direction === 'to_receive';

  entry.status = 'paid';
  entry.paidAt = new Date();
  entry.paidBy = actorId;
  entry.referenceNumber = String(referenceNumber || '').trim();
  if (note) entry.note = String(note).trim();
  entry.history.push({
    status: 'paid',
    note:
      note ||
      `${isRecovery ? 'Recovery' : 'Payout'} marked ${isRecovery ? 'received' : 'paid'}${
        entry.referenceNumber ? ` (Ref: ${entry.referenceNumber})` : ''
      }`,
    amount: entry.amount,
    actorId,
    actorRole,
    at: new Date(),
  });
  await entry.save();

  await createPaymentRecord({
    entryDate: entry.paidAt,
    direction: isRecovery ? 'credit' : 'debit',
    settlement: 'external',
    channel: channel || 'bank',
    purpose: isRecovery ? 'recovery' : 'payout',
    source: 'system',
    amount: entry.amount,
    referenceType: 'PaymentEntry',
    referenceId: entry._id,
    orderId: entry.orderId || null,
    orderNumber: entry.orderNumber || '',
    userId: entry.userId || null,
    userName: entry.userName || '',
    userEmail: entry.userEmail || '',
    userMobile: entry.userMobile || '',
    description: isRecovery
      ? `Recovery received from ${entry.payeeRole}${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`
      : `Partner payout to ${entry.payeeRole}${entry.orderNumber ? ` for ${entry.orderNumber}` : ''}`,
    note: entry.referenceNumber ? `Ref: ${entry.referenceNumber}` : note || '',
    dedupeKey: `partner-payout-payment:${entry._id}`,
    createdBy: actorId,
  });

  await audit({
    action: isRecovery ? 'recovery_received' : 'payout_paid',
    message: `${entry.payeeRole} ${isRecovery ? 'recovery' : 'payout'} of ₹${round2(entry.amount).toFixed(2)} marked ${
      isRecovery ? 'received' : 'paid'
    }${entry.referenceNumber ? ` (Ref: ${entry.referenceNumber})` : ''}`,
    entryId: entry._id,
    payeeRole: entry.payeeRole,
    userId: entry.userId,
    orderId: entry.orderId,
    orderNumber: entry.orderNumber,
    amount: entry.amount,
    status: 'paid',
    actorId,
    actorRole,
    metadata: { referenceNumber: entry.referenceNumber, direction: entry.direction || 'to_pay' },
  });

  if (entry.userId) {
    await sendNotification({
      recipients: [entry.userId],
      actorId,
      type: isRecovery ? 'payout_recovery_received' : 'payout_paid',
      title: isRecovery
        ? `Recovery Received: ₹${Number(entry.amount || 0).toFixed(2)}`
        : `Payout Paid: ₹${Number(entry.amount || 0).toFixed(2)}`,
      message: isRecovery
        ? `A recovery of ₹${Number(entry.amount || 0).toFixed(2)} for ${
            entry.orderNumber || 'your order'
          } has been settled${entry.referenceNumber ? ` (Reference: ${entry.referenceNumber})` : ''}.`
        : `Your payout for ${entry.orderNumber || 'your order'} has been marked paid${
            entry.referenceNumber ? ` (Reference: ${entry.referenceNumber})` : ''
          }.`,
      entityType: 'PaymentEntry',
      entityId: entry._id,
      actionUrl: '#dashboard/my_payments',
    });
  }

  return entry;
}

/**
 * Reconciles the delivery partner assigned to an order:
 *  - cancels the old partner's unpaid payout when reassigned / removed,
 *  - creates a payout for the new partner immediately.
 */
async function syncDeliveryPartnerPayout({ order, previousPartnerId, actorId = null, actorRole = 'system' }) {
  if (!order) return { cancelled: 0, created: 0 };

  if (previousPartnerId && toId(previousPartnerId) !== toId(order.deliveryPartnerId)) {
    const oldEntries = await PaymentEntry.find({
      orderId: order._id,
      entryType: 'partner_payout',
      payeeRole: 'delivery_partner',
      userId: previousPartnerId,
      status: { $in: ACTIVE_PAYOUT_STATUSES },
    });
    for (const entry of oldEntries) {
      entry.status = 'cancelled';
      entry.cancelledAt = new Date();
      entry.cancelReason = 'Delivery partner reassigned';
      entry.history.push({
        status: 'cancelled',
        note: 'Delivery partner reassigned before payout.',
        amount: entry.amount,
        actorId,
        actorRole,
        at: new Date(),
      });
      await entry.save();
      await audit({
        action: 'delivery_partner_reassigned',
        message: `Old delivery partner payout cancelled for ${order.orderNumber}`,
        entryId: entry._id,
        payeeRole: 'delivery_partner',
        userId: entry.userId,
        orderId: order._id,
        orderNumber: order.orderNumber,
        amount: entry.amount,
        status: 'cancelled',
        actorId,
        actorRole,
      });
    }
  }

  const result = await ensurePayoutEntriesForOrder(order, { actorId, actorRole });
  return { created: result.created };
}

/**
 * Called when an order transitions to delivered. Ensures payout entries exist
 * and stamps the eligibility date (delivered + return window + 3 days) on both
 * the order and its payouts. The actual release still happens at midnight.
 */
async function handleOrderDelivered(order, options = {}) {
  if (!order) return { eligibleAt: null };
  const eligibleAt = computePayoutEligibleAt(order);
  if (eligibleAt && !order.payoutEligibleAt) {
    order.payoutEligibleAt = eligibleAt;
  }
  const ensured = await ensurePayoutEntriesForOrder(order, options);
  await PaymentEntry.updateMany(
    { orderId: order._id, entryType: 'partner_payout', status: 'in_progress' },
    { $set: { eligibleAt: order.payoutEligibleAt || eligibleAt || null } }
  );
  await audit({
    action: 'order_delivered',
    message: `Order ${order.orderNumber} delivered. Payout eligibility at ${
      (order.payoutEligibleAt || eligibleAt || new Date()).toISOString()
    }.`,
    orderId: order._id,
    orderNumber: order.orderNumber,
    actorId: options.actorId || null,
    actorRole: options.actorRole || 'system',
    metadata: { eligibleAt: order.payoutEligibleAt || eligibleAt || null, created: ensured.created },
  });
  return { eligibleAt: order.payoutEligibleAt || eligibleAt, created: ensured.created };
}

/**
 * The midnight sweep. Runs once per calendar day across the cluster thanks to
 * the SchedulerLock atomic claim (see payoutScheduler.js). Also acts as a
 * catch-up for orders that became eligible while no worker was online.
 */
async function runPayoutEligibilitySweep(options = {}) {
  const startedAt = Date.now();
  const now = options.now || new Date();
  const actorId = options.actorId || null;
  const actorRole = options.actorRole || 'system';
  const maxBatches = Math.max(1, Number(options.maxBatches) || 10);
  const batchSize = Math.max(1, Number(options.batchSize) || 200);

  let scanned = 0;
  let eligibleOrders = 0;
  let releasedEntries = 0;
  let createdEntries = 0;

  for (let batch = 0; batch < maxBatches; batch += 1) {
    const orders = await Order.find({
      orderStatus: 'delivered',
      deliveredAt: { $ne: null },
      payoutsReleasedAt: null,
    })
      .sort({ deliveredAt: 1 })
      .limit(batchSize)
      .lean();

    if (orders.length === 0) break;

    let progressed = false;
    for (const order of orders) {
      scanned += 1;
      const eligibleAt = order.payoutEligibleAt || computePayoutEligibleAt(order);
      if (!eligibleAt) continue;

      if (!order.payoutEligibleAt) {
        await Order.updateOne(
          { _id: order._id, payoutEligibleAt: null },
          { $set: { payoutEligibleAt: eligibleAt } }
        );
      }

      if (new Date(eligibleAt).getTime() > now.getTime()) continue;
      progressed = true;
      eligibleOrders += 1;

      // Backfill payouts for orders created before this feature shipped.
      const ensured = await ensurePayoutEntriesForOrder(
        { ...order, payoutEligibleAt: eligibleAt },
        { actorId, actorRole }
      );
      createdEntries += ensured.created;

      const released = await releaseOrderPayouts(
        { ...order, payoutEligibleAt: eligibleAt },
        {
          actorId,
          actorRole,
          trigger: options.trigger || 'scheduler',
          note: 'Daily midnight sweep: return window + 3 day cooling-off completed.',
        }
      );
      releasedEntries += released.released;

      await Order.updateOne(
        { _id: order._id, payoutsReleasedAt: null },
        { $set: { payoutsReleasedAt: new Date(), payoutEligibleAt: eligibleAt } }
      );
    }

    if (!progressed) break;
  }

  const durationMs = Date.now() - startedAt;
  const summary = { scanned, eligibleOrders, releasedEntries, createdEntries, durationMs };

  await audit({
    action: 'eligibility_sweep',
    message: `Payout eligibility sweep complete: ${eligibleOrders} order(s), ${releasedEntries} payout(s) released.`,
    amount: 0,
    status: 'completed',
    actorId,
    actorRole,
    metadata: { ...summary, trigger: options.trigger || 'scheduler' },
  });

  if (releasedEntries > 0) {
    await notifyPayoutAdmins({
      actorId,
      type: 'payouts_ready',
      title: `${releasedEntries} payout(s) ready in To Pay`,
      message: `${eligibleOrders} delivered order(s) completed their return window + cooling-off. ${releasedEntries} payout(s) are now processing in Admin To Pay.`,
      entityType: 'PaymentEntry',
      actionUrl: '#dashboard/payments_to_pay',
    });
  }

  return summary;
}

/** Formats the partner-facing status label. */
function payoutStatusLabel(status) {
  switch (status) {
    case 'in_progress':
      return 'In Progress';
    case 'processing':
      return 'Processing Now';
    case 'paid':
      return 'Paid';
    case 'cancelled':
      return 'Cancelled';
    case 'pending':
      return 'Pending';
    default:
      return status ? String(status).replace(/_/g, ' ') : '—';
  }
}

module.exports = {
  PAYOUT_ROLES,
  ACTIVE_PAYOUT_STATUSES,
  round2,
  audit,
  getCommissionConfigMap,
  calcCommission,
  computeOrderPayoutBreakdowns,
  computePayoutEligibleAt,
  ensurePayoutEntriesForOrder,
  releaseOrderPayouts,
  releaseOrderPayoutsEarly,
  cancelPayoutsForOrder,
  adjustSellerPayoutForReturn,
  markPartnerPayoutPaid,
  syncDeliveryPartnerPayout,
  handleOrderDelivered,
  runPayoutEligibilitySweep,
  payoutStatusLabel,
};
