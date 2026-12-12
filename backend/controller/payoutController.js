const mongoose = require('mongoose');
const Order = require('../models/Order');
const PaymentEntry = require('../models/PaymentEntry');
const PayoutAuditLog = require('../models/PayoutAuditLog');
const SchedulerLock = require('../models/SchedulerLock');
const { buildXlsxBuffer, buildPdfBuffer } = require('../utils/exportBuilder');
const {
  runPayoutEligibilitySweep,
  computeOrderPayoutBreakdowns,
  getCommissionConfigMap,
  payoutStatusLabel,
  releaseOrderPayoutsEarly,
  round2,
} = require('../utils/payoutService');
const {
  getRegionalScope,
  buildSellerGeoScopeFragment,
} = require('../utils/regionalScope');

const PARTNER_ROLES = ['seller', 'franchise', 'delivery_partner'];
const ROLE_LABELS = {
  customer: 'Customer',
  seller: 'Seller',
  franchise: 'Franchise',
  delivery_partner: 'Delivery Partner',
};
const ADMIN_VIEWER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
// Only Super Admin / Admin may see the whole platform's financials.
const GLOBAL_VIEWER_ROLES = ['super_admin', 'admin'];

const PAYOUT_STATUSES = ['in_progress', 'processing', 'paid', 'cancelled'];

function getActiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  if (roles.includes('super_admin')) return 'super_admin';
  return roles[0] || '';
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBoundary(value, endOfDay = false) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Resolves the operations overview window.
 *  - this_month / last_month
 *  - this_fy / last_fy   (Indian financial year: 1 April - 31 March)
 *  - custom              (dateFrom / dateTo)
 * Defaults to the current month.
 */
function resolveDateRange(query = {}, now = new Date()) {
  const preset = String(query.range || 'this_month').trim().toLowerCase();
  if (preset === 'custom') {
    const from = parseBoundary(query.dateFrom, false);
    const to = parseBoundary(query.dateTo, true);
    return {
      preset,
      from: from || new Date(now.getFullYear(), now.getMonth(), 1),
      to: to || now,
    };
  }

  const y = now.getFullYear();
  const m = now.getMonth();

  if (preset === 'last_month') {
    return { preset, from: new Date(y, m - 1, 1), to: new Date(y, m, 0, 23, 59, 59, 999) };
  }

  if (preset === 'this_fy' || preset === 'last_fy') {
    // Indian FY starts in April (month index 3).
    const fyStartYear = m >= 3 ? y : y - 1;
    const startYear = preset === 'last_fy' ? fyStartYear - 1 : fyStartYear;
    return {
      preset,
      from: new Date(startYear, 3, 1),
      to: new Date(startYear + 1, 2, 31, 23, 59, 59, 999),
    };
  }

  return { preset: 'this_month', from: new Date(y, m, 1), to: new Date(y, m + 1, 0, 23, 59, 59, 999) };
}

/**
 * Resolves the caller's scope.
 *  - partner roles are scoped to their own orders/payouts
 *  - Super Admin / Admin can see everything
 *  - Technical Support Managers can see partner payout queues but not platform P&L
 */
function resolveScope(req) {
  const activeRole = getActiveRole(req);
  const userId = req.user?._id || null;
  const isGlobal = GLOBAL_VIEWER_ROLES.includes(activeRole);
  const isAdminViewer = ADMIN_VIEWER_ROLES.includes(activeRole);
  const isPartner = PARTNER_ROLES.includes(activeRole);
  // SPM sees their state's orders, DPM their district's (by seller geography).
  const regional = getRegionalScope(req);
  const isRegionalManager = regional.isRegionalManager;

  return {
    activeRole,
    userId,
    isGlobal,
    isAdminViewer,
    isPartner,
    isRegionalManager,
    hasJurisdiction: regional.hasJurisdiction,
    regionalOrderFilter: isRegionalManager ? buildSellerGeoScopeFragment(regional) : {},
    canSeePlatformProfit: isGlobal,
  };
}

function orderScopeFilter(scope) {
  if (scope.isGlobal) return {};
  if (scope.activeRole === 'seller') return { sellerId: scope.userId };
  if (scope.activeRole === 'franchise') return { franchiseId: scope.userId };
  if (scope.activeRole === 'delivery_partner') return { deliveryPartnerId: scope.userId };
  if (scope.isRegionalManager) return scope.regionalOrderFilter || { _id: null };
  // Customer support managers see the whole operational picture without profit.
  return {};
}

/* ------------------------------------------------------------------ */
/* My Payments (partner)                                               */
/* ------------------------------------------------------------------ */

/**
 * GET /api/payouts/my
 * Paginated payout history for the signed-in seller / franchise / delivery
 * partner, plus a status summary for the top cards.
 */
exports.getMyPayouts = async (req, res) => {
  try {
    const activeRole = getActiveRole(req);
    const requestedRole = String(req.query.role || '').trim().toLowerCase();
    const payeeRole =
      PARTNER_ROLES.includes(activeRole)
        ? activeRole
        : PARTNER_ROLES.includes(requestedRole)
          ? requestedRole
          : '';

    if (!payeeRole) {
      return res.status(403).json({
        status: 'error',
        message: 'My Payments is only available to seller, franchise and delivery partner accounts.',
      });
    }

    const userId = req.user._id;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'all').trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));

    const conditions = [{ entryType: 'partner_payout', payeeRole, userId }];
    if (status && status !== 'all' && PAYOUT_STATUSES.includes(status)) {
      conditions.push({ status });
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { orderNumber: rx },
          { referenceNumber: rx },
          { reason: rx },
          { note: rx },
        ],
      });
    }
    const filter = { $and: conditions };

    const [items, total, summaryAgg] = await Promise.all([
      PaymentEntry.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PaymentEntry.countDocuments(filter),
      PaymentEntry.aggregate([
        { $match: { entryType: 'partner_payout', payeeRole, userId } },
        {
          $group: {
            _id: { status: '$status', direction: '$direction' },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const summary = {
      inProgressTotal: 0,
      inProgressCount: 0,
      processingTotal: 0,
      processingCount: 0,
      paidTotal: 0,
      paidCount: 0,
      cancelledTotal: 0,
      cancelledCount: 0,
      recoveryDueTotal: 0,
      recoveryDueCount: 0,
      recoverySettledTotal: 0,
      recoverySettledCount: 0,
      lifetimeTotal: 0,
    };
    for (const row of summaryAgg) {
      const totalValue = round2(row.total);
      const key = String(row._id?.status || '');
      const direction = row._id?.direction === 'to_receive' ? 'to_receive' : 'to_pay';

      if (direction === 'to_receive') {
        // Recovery raised on the seller after an already-paid payout was hit by
        // a return. Money flows back to the platform, not out to the partner.
        if (key === 'in_progress' || key === 'processing') {
          summary.recoveryDueTotal = round2(summary.recoveryDueTotal + totalValue);
          summary.recoveryDueCount += row.count;
        } else if (key === 'paid') {
          summary.recoverySettledTotal = round2(summary.recoverySettledTotal + totalValue);
          summary.recoverySettledCount += row.count;
        }
        continue;
      }

      if (key === 'in_progress') {
        summary.inProgressTotal = totalValue;
        summary.inProgressCount = row.count;
      } else if (key === 'processing') {
        summary.processingTotal = totalValue;
        summary.processingCount = row.count;
      } else if (key === 'paid') {
        summary.paidTotal = totalValue;
        summary.paidCount = row.count;
      } else if (key === 'cancelled') {
        summary.cancelledTotal = totalValue;
        summary.cancelledCount = row.count;
      }
      if (key !== 'cancelled') summary.lifetimeTotal = round2(summary.lifetimeTotal + totalValue);
    }

    const data = items.map((entry) => ({
      ...entry,
      statusLabel: payoutStatusLabel(entry.status),
    }));

    return res.status(200).json({
      status: 'success',
      role: payeeRole,
      data,
      summary,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getMyPayouts Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payments.' });
  }
};

/**
 * GET /api/payouts/my/:id
 * Complete order details + the full payout breakout for one payout entry.
 */
exports.getMyPayoutDetail = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid payout ID.' });
    }

    const entry = await PaymentEntry.findById(id).lean();
    if (!entry || entry.entryType !== 'partner_payout') {
      return res.status(404).json({ status: 'error', message: 'Payout not found.' });
    }

    const activeRole = getActiveRole(req);
    const isOwner = String(entry.userId) === String(req.user._id);
    if (!isOwner && !ADMIN_VIEWER_ROLES.includes(activeRole)) {
      return res.status(403).json({ status: 'error', message: 'You cannot view this payout.' });
    }

    const order = entry.orderId
      ? await Order.findById(entry.orderId).lean()
      : null;

    // Recompute the live breakdown so historical entries created before a
    // commission change still show a coherent money split. Recovery entries are
    // snapshots of the return adjustment and must not be recomputed from the
    // order's current commission configuration.
    let liveBreakdown = entry.breakdown || {};
    if (order && entry.direction !== 'to_receive') {
      try {
        const commissionMap = await getCommissionConfigMap();
        const breakdowns = computeOrderPayoutBreakdowns(order, commissionMap);
        liveBreakdown = {
          ...breakdowns[entry.payeeRole],
          adjustments: entry.breakdown?.adjustments || {},
          returns: entry.breakdown?.returns || [],
          recovery: entry.breakdown?.recovery || null,
          payout: {
            amount: entry.amount,
            status: entry.status,
            statusLabel: payoutStatusLabel(entry.status),
            eligibleAt: entry.eligibleAt,
            paidAt: entry.paidAt,
            referenceNumber: entry.referenceNumber,
          },
        };
      } catch (breakdownError) {
        console.error('getMyPayoutDetail breakdown error:', breakdownError.message);
      }
    }
    liveBreakdown = {
      ...liveBreakdown,
      recovery: entry.breakdown?.recovery || liveBreakdown.recovery || null,
      payout: {
        amount: entry.amount,
        status: entry.status,
        statusLabel: payoutStatusLabel(entry.status),
        eligibleAt: entry.eligibleAt,
        paidAt: entry.paidAt,
        referenceNumber: entry.referenceNumber,
      },
    };

    const auditTrail = await PayoutAuditLog.find({ entryId: entry._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: {
        entry: {
          ...entry,
          statusLabel: payoutStatusLabel(entry.status),
        },
        order,
        breakdown: liveBreakdown,
        history: entry.history || [],
        auditTrail,
      },
    });
  } catch (error) {
    console.error('getMyPayoutDetail Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payout details.' });
  }
};

/* ------------------------------------------------------------------ */
/* Operations Overview                                                 */
/* ------------------------------------------------------------------ */

/**
 * GET /api/payouts/overview
 * Order pipeline counts, collections, commission, GST, payout status and a
 * time series for the P&L graph. Partners see their own numbers; admins see
 * the whole platform.
 */
exports.getOperationsOverview = async (req, res) => {
  try {
    const scope = resolveScope(req);
    const { preset, from, to } = resolveDateRange(req.query);
    const dateFilter = { createdAt: { $gte: from, $lte: to } };
    const orderFilter = { $and: [orderScopeFilter(scope), dateFilter] };

    // Regional managers: payouts/returns are scoped through the orders of
    // sellers inside their state/district (payout entries carry orderId).
    let regionalOrderIds = null;
    if (scope.isRegionalManager) {
      regionalOrderIds = scope.hasJurisdiction
        ? await Order.distinct('_id', scope.regionalOrderFilter)
        : [];
    }

    const payoutFilter = {
      entryType: 'partner_payout',
      ...(scope.isGlobal
        ? {}
        : scope.activeRole === 'customer_support_manager'
          ? {}
          : scope.isRegionalManager
            ? { orderId: { $in: regionalOrderIds || [] } }
            : { userId: scope.userId, payeeRole: scope.activeRole }),
      createdAt: { $gte: from, $lte: to },
    };

    const [
      statusAgg,
      moneyAgg,
      payoutAgg,
      recoveryAgg,
      payoutRoleAgg,
      monthlyOrders,
      monthlyPayouts,
    ] = await Promise.all([
      Order.aggregate([
        { $match: orderFilter },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        {
          $match: {
            $and: [orderScopeFilter(scope), dateFilter, { orderStatus: { $nin: ['cancelled', 'rejected', 'failed'] } }],
          },
        },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            grossCollections: { $sum: '$grandTotal' },
            goodsValue: { $sum: '$itemsSubtotal' },
            gstTotal: { $sum: '$gstTotal' },
            shippingTotal: { $sum: '$totalShippingCharge' },
            sellerShipping: { $sum: '$sellerShippingContribution' },
            couponTotal: { $sum: '$couponDiscount' },
            platformCommissionTotal: { $sum: '$platformCommissionTotal' },
          },
        },
      ]),
      PaymentEntry.aggregate([
        { $match: { ...payoutFilter, direction: 'to_pay' } },
        { $group: { _id: '$status', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      PaymentEntry.aggregate([
        { $match: { ...payoutFilter, direction: 'to_receive' } },
        { $group: { _id: '$status', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      PaymentEntry.aggregate([
        {
          $match: {
            entryType: 'partner_payout',
            createdAt: { $gte: from, $lte: to },
            ...(scope.isGlobal || scope.activeRole === 'customer_support_manager'
              ? {}
              : scope.isRegionalManager
                ? { orderId: { $in: regionalOrderIds || [] } }
                : { userId: scope.userId, payeeRole: scope.activeRole }),
          },
        },
        {
          $group: {
            _id: { role: '$payeeRole', status: '$status', direction: '$direction' },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: orderFilter },
        {
          $group: {
            _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: { $sum: '$grandTotal' },
            gst: { $sum: '$gstTotal' },
          },
        },
        { $sort: { '_id.y': 1, '_id.m': 1 } },
      ]),
      PaymentEntry.aggregate([
        { $match: { ...payoutFilter, direction: 'to_pay' } },
        {
          $group: {
            _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
            payout: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.y': 1, '_id.m': 1 } },
      ]),
    ]);

    const statusCounts = {
      placed: 0,
      confirmed: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      rejected: 0,
      failed: 0,
      payment_pending: 0,
    };
    let totalOrders = 0;
    for (const row of statusAgg) {
      const key = String(row._id || '');
      if (key in statusCounts) statusCounts[key] = row.count;
      totalOrders += row.count;
    }

    // Returns within the window (linked orders in scope).
    const Return = require('../models/OrderReturn');
    let returnScopeFilter = {};
    if (!scope.isGlobal && scope.isRegionalManager) {
      returnScopeFilter = { orderId: { $in: regionalOrderIds || [] } };
    } else if (!scope.isGlobal && scope.activeRole === 'seller') {
      returnScopeFilter = { sellerId: scope.userId };
    } else if (!scope.isGlobal && scope.activeRole === 'franchise') {
      returnScopeFilter = { franchiseId: scope.userId };
    } else if (!scope.isGlobal && scope.activeRole === 'delivery_partner') {
      // Returns are not stamped with a delivery partner, so scope them through
      // the orders the partner was assigned to inside the reporting window.
      const partnerOrderIds = await Order.distinct('_id', {
        deliveryPartnerId: scope.userId,
        createdAt: { $gte: from, $lte: to },
      });
      returnScopeFilter = { orderId: { $in: partnerOrderIds } };
    }
    const returnAgg = await Return.aggregate([
      {
        $match: {
          createdAt: { $gte: from, $lte: to },
          ...returnScopeFilter,
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 }, refund: { $sum: '$refundAmount' } } },
    ]);
    const returns = { total: 0, refunded: 0, refundAmount: 0 };
    for (const row of returnAgg) {
      returns.total += row.count;
      if (String(row._id) === 'refunded') {
        returns.refunded += row.count;
        returns.refundAmount = round2(returns.refundAmount + Number(row.refund || 0));
      }
    }

    const money = moneyAgg[0] || {};
    const grossCollections = round2(money.grossCollections);
    const gstTotal = round2(money.gstTotal);
    const sellerShipping = round2(money.sellerShipping);

    const payouts = {
      inProgressTotal: 0,
      inProgressCount: 0,
      processingTotal: 0,
      processingCount: 0,
      paidTotal: 0,
      paidCount: 0,
      cancelledTotal: 0,
      cancelledCount: 0,
    };
    const recoveries = {
      dueTotal: 0,
      dueCount: 0,
      settledTotal: 0,
      settledCount: 0,
    };
    for (const row of payoutAgg) {
      const key = String(row._id || '');
      const total = round2(row.total);
      if (key === 'in_progress') {
        payouts.inProgressTotal = total;
        payouts.inProgressCount = row.count;
      } else if (key === 'processing') {
        payouts.processingTotal = total;
        payouts.processingCount = row.count;
      } else if (key === 'paid') {
        payouts.paidTotal = total;
        payouts.paidCount = row.count;
      } else if (key === 'cancelled') {
        payouts.cancelledTotal = total;
        payouts.cancelledCount = row.count;
      }
    }
    for (const row of recoveryAgg) {
      const key = String(row._id || '');
      const total = round2(row.total);
      if (key === 'in_progress' || key === 'processing') {
        recoveries.dueTotal = round2(recoveries.dueTotal + total);
        recoveries.dueCount += row.count;
      } else if (key === 'paid') {
        recoveries.settledTotal = round2(recoveries.settledTotal + total);
        recoveries.settledCount += row.count;
      }
    }

    const byRole = { seller: 0, franchise: 0, delivery_partner: 0 };
    for (const row of payoutRoleAgg) {
      // Recovery entries (direction `to_receive`) flow back to the platform
      // and must not count as commission paid to the partner.
      if (row._id?.direction === 'to_receive') continue;
      const role = row._id?.role;
      if (role && role in byRole && row._id?.status !== 'cancelled') {
        byRole[role] = round2(byRole[role] + Number(row.total || 0));
      }
    }

    // Platform profit: seller commission - franchise commission - delivery
    // commission. Only Super Admin / Admin see this number; others get null.
    let platform = null;
    if (scope.canSeePlatformProfit) {
      let sellerCommission = 0;
      let franchiseCommission = 0;
      let deliveryCommission = 0;
      try {
        const commissionMap = await getCommissionConfigMap();
        const goodsBase = round2(Number(money.goodsValue || 0) - Number(money.couponTotal || 0));
        const orderCount = Number(money.orders || 0);
        const pct = (config) => {
          if (!config) return 0;
          if (config.commissionType === 'percent') return round2((goodsBase * Number(config.amount || 0)) / 100);
          return round2(Number(config.amount || 0) * orderCount);
        };
        sellerCommission = pct(commissionMap.seller);
        franchiseCommission = pct(commissionMap.franchise);
        deliveryCommission = pct(commissionMap.delivery_partner);
      } catch (commissionError) {
        console.error('overview commission error:', commissionError.message);
      }
      const platformNet = round2(sellerCommission - franchiseCommission - deliveryCommission);
      platform = {
        goodsBase: round2(Number(money.goodsValue || 0) - Number(money.couponTotal || 0)),
        sellerCommission,
        franchiseCommission,
        deliveryCommission,
        platformNet,
        gstTotal,
        sellerShipping,
        sellerPayoutTotal: round2(
          Math.max(0, Number(money.goodsValue || 0) - sellerCommission - sellerShipping)
        ),
        pnl: platformNet,
      };
    }

    // Monthly series merged by year-month.
    const seriesMap = new Map();
    const monthLabel = (y, m) =>
      new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    for (const row of monthlyOrders) {
      const key = `${row._id.y}-${String(row._id.m).padStart(2, '0')}`;
      seriesMap.set(key, {
        key,
        label: monthLabel(row._id.y, row._id.m),
        orders: row.orders || 0,
        revenue: round2(row.revenue),
        gst: round2(row.gst),
        payout: 0,
      });
    }
    for (const row of monthlyPayouts) {
      const key = `${row._id.y}-${String(row._id.m).padStart(2, '0')}`;
      const current = seriesMap.get(key) || {
        key,
        label: monthLabel(row._id.y, row._id.m),
        orders: 0,
        revenue: 0,
        gst: 0,
        payout: 0,
      };
      current.payout = round2(current.payout + Number(row.payout || 0));
      seriesMap.set(key, current);
    }
    const series = Array.from(seriesMap.values()).sort((a, b) => (a.key < b.key ? -1 : 1));

    const commissions = {
      paidToSeller: byRole.seller,
      paidToFranchise: byRole.franchise,
      paidToDeliveryPartner: byRole.delivery_partner,
      total: round2(byRole.seller + byRole.franchise + byRole.delivery_partner),
    };

    const schedulerLock = await SchedulerLock.findOne({ key: 'partner-payout-eligibility' }).lean();

    return res.status(200).json({
      status: 'success',
      data: {
        scope: {
          activeRole: scope.activeRole,
          isGlobal: scope.isGlobal,
          canSeePlatformProfit: scope.canSeePlatformProfit,
        },
        range: { preset, from, to },
        orderStats: {
          total: totalOrders,
          placed: statusCounts.placed + statusCounts.payment_pending,
          confirmed: statusCounts.confirmed,
          packed: statusCounts.packed,
          shipped: statusCounts.shipped,
          inTransit: statusCounts.shipped,
          delivered: statusCounts.delivered,
          completed: statusCounts.delivered,
          cancelled: statusCounts.cancelled + statusCounts.rejected + statusCounts.failed,
          paymentPending: statusCounts.payment_pending,
        },
        returns,
        money: {
          grossCollections,
          goodsValue: round2(money.goodsValue),
          gstTotal,
          shippingTotal: round2(money.shippingTotal),
          sellerShipping,
          couponTotal: round2(money.couponTotal),
        },
        payouts,
        recoveries,
        commissions,
        platform,
        chart: series,
        scheduler: schedulerLock
          ? {
              lastRunDate: schedulerLock.lastRunDate,
              lastStatus: schedulerLock.lastStatus,
              lastFinishedAt: schedulerLock.lastFinishedAt,
              lastMessage: schedulerLock.lastMessage,
            }
          : null,
        generatedAt: new Date(),
      },
    });
  } catch (error) {
    console.error('getOperationsOverview Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load operations overview.' });
  }
};

/* ------------------------------------------------------------------ */
/* Admin actions / reports                                             */
/* ------------------------------------------------------------------ */

/**
 * POST /api/payouts/release-order/:orderId
 * Admin / Super Admin / Technical Support Manager: release payouts immediately,
 * bypassing the return window + cooling-off. This also closes returns for the order.
 */
exports.releaseOrderPayoutEarly = async (req, res) => {
  try {
    const scope = resolveScope(req);
    if (!ADMIN_VIEWER_ROLES.includes(scope.activeRole)) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }

    const { orderId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(orderId || ''))) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    const result = await releaseOrderPayoutsEarly(order, {
      actorId: req.user._id,
      actorRole: scope.activeRole,
    });

    if (result.skipped) {
      const message =
        result.reason === 'not_delivered'
          ? 'Payout can only be released early for delivered orders.'
          : 'Unable to release payout for this order.';
      return res.status(400).json({ status: 'error', message });
    }

    return res.status(200).json({
      status: 'success',
      message: result.alreadyEarly
        ? 'Payout was already released early for this order. Return window remains closed.'
        : `Payout released early. ${result.released} payout(s) moved to Processing. Customer returns are now disabled for this order.`,
      data: {
        orderId: order._id,
        orderNumber: order.orderNumber,
        payoutReleasedEarlyAt: order.payoutReleasedEarlyAt,
        payoutsReleasedAt: order.payoutsReleasedAt,
        released: result.released,
        alreadyEarly: result.alreadyEarly,
      },
    });
  } catch (error) {
    console.error('releaseOrderPayoutEarly Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to release payout early.' });
  }
};

/**
 * POST /api/payouts/run-eligibility
 * Manual trigger for the midnight sweep (Super Admin / Admin).
 */
exports.runEligibilityNow = async (req, res) => {
  try {
    const scope = resolveScope(req);
    if (!scope.isGlobal) {
      return res.status(403).json({ status: 'error', message: 'Only Super Admin / Admin can run the payout sweep.' });
    }
    const summary = await runPayoutEligibilitySweep({
      trigger: 'manual',
      actorId: req.user._id,
      actorRole: scope.activeRole,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Payout eligibility sweep completed.',
      data: summary,
    });
  } catch (error) {
    console.error('runEligibilityNow Error:', error);
    return res.status(500).json({ status: 'error', message: 'Payout sweep failed.' });
  }
};

const EXPORT_HEADERS = [
  'Order No',
  'Partner Role',
  'Partner',
  'Amount (INR)',
  'Status',
  'Eligible At',
  'Paid At',
  'Reference',
  'Created At',
];

/**
 * GET /api/payouts/export?format=xlsx|pdf
 * Exports all payout entries matching the active filters.
 */
exports.exportPayouts = async (req, res) => {
  try {
    const scope = resolveScope(req);
    const format = String(req.query.format || 'xlsx').trim().toLowerCase();
    const { preset, from, to } = resolveDateRange(req.query);
    const status = String(req.query.status || 'all').trim().toLowerCase();
    const payeeRole = String(req.query.payeeRole || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim();

    const conditions = [
      { entryType: 'partner_payout' },
      { createdAt: { $gte: from, $lte: to } },
    ];
    if (scope.isRegionalManager) {
      const regionalOrderIds = scope.hasJurisdiction
        ? await Order.distinct('_id', scope.regionalOrderFilter)
        : [];
      conditions.push({ orderId: { $in: regionalOrderIds } });
    } else if (scope.isPartner) {
      conditions.push({ userId: scope.userId, payeeRole: scope.activeRole });
    } else if (scope.activeRole === 'customer_support_manager') {
      // Support sees partner payouts, never customer refunds.
    } else if (payeeRole && PARTNER_ROLES.includes(payeeRole)) {
      conditions.push({ payeeRole });
    } else {
      conditions.push({ payeeRole: { $in: PARTNER_ROLES } });
    }
    if (status && PAYOUT_STATUSES.includes(status)) conditions.push({ status });
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      conditions.push({ $or: [{ orderNumber: rx }, { userName: rx }, { referenceNumber: rx }] });
    }
    const filter = { $and: conditions };

    const entries = await PaymentEntry.find(filter).sort({ createdAt: -1 }).limit(10000).lean();

    const rows = entries.map((entry) => [
      entry.orderNumber || '',
      ROLE_LABELS[entry.payeeRole] || entry.payeeRole,
      entry.userName || '',
      round2(entry.amount),
      payoutStatusLabel(entry.status),
      entry.eligibleAt ? new Date(entry.eligibleAt).toLocaleDateString('en-IN') : '',
      entry.paidAt ? new Date(entry.paidAt).toLocaleDateString('en-IN') : '',
      entry.referenceNumber || '',
      new Date(entry.createdAt).toLocaleDateString('en-IN'),
    ]);

    const stamp = new Date().toISOString().slice(0, 10);
    const rangeLabel = `${from.toLocaleDateString('en-IN')} to ${to.toLocaleDateString('en-IN')}`;
    const totalAmount = round2(entries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0));

    if (format === 'pdf') {
      const buffer = buildPdfBuffer({
        title: 'Bazardoot Partner Payouts',
        subtitle: `${rangeLabel} | ${preset} | Total: Rs.${totalAmount.toFixed(2)}`,
        columns: [
          { label: 'Order No', width: 92 },
          { label: 'Role', width: 78 },
          { label: 'Partner', width: 118 },
          { label: 'Amount (INR)', width: 84, align: 'right' },
          { label: 'Status', width: 72 },
          { label: 'Paid At', width: 72 },
          { label: 'Reference', width: 100 },
        ],
        rows,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="partner-payouts-${stamp}.pdf"`);
      return res.send(buffer);
    }

    const sheetRows = [EXPORT_HEADERS, ...rows];
    sheetRows.push([]);
    sheetRows.push(['Total', '', '', totalAmount, '', '', '', '', '']);
    const buffer = buildXlsxBuffer('Partner Payouts', sheetRows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="partner-payouts-${stamp}.xlsx"`);
    return res.send(buffer);
  } catch (error) {
    console.error('exportPayouts Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to export payouts.' });
  }
};

/**
 * GET /api/payouts/audit
 * Append-only audit trail (Super Admin / Admin / Technical Support).
 */
exports.getPayoutAuditTrail = async (req, res) => {
  try {
    const scope = resolveScope(req);
    if (!scope.isAdminViewer) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const action = String(req.query.action || '').trim();
    const search = String(req.query.search || '').trim();
    const conditions = [];
    if (action && action !== 'all') conditions.push({ action });
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [{ action: rx }, { message: rx }, { orderNumber: rx }, { entryType: rx }],
      });
    }
    if (!scope.isGlobal && scope.activeRole === 'customer_support_manager') {
      conditions.push({ entryType: 'partner_payout' });
    }
    const filter = conditions.length ? { $and: conditions } : {};

    const [items, total] = await Promise.all([
      PayoutAuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PayoutAuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error('getPayoutAuditTrail Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load audit trail.' });
  }
};

exports.PARTNER_ROLES = PARTNER_ROLES;
exports.ADMIN_VIEWER_ROLES = ADMIN_VIEWER_ROLES;
exports.resolveDateRange = resolveDateRange;
