const mongoose = require('mongoose');
const OrderReturn = require('../models/OrderReturn');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { sendNotification } = require('../utils/notificationService');
const { isPointInGeoJsonPolygon } = require('../utils/shippingResolver');
const { adjustSellerPayoutForReturn } = require('../utils/payoutService');

const RETURN_MANAGER_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'spm',
  'dpm',
  'franchise',
  'seller',
];

// Support agents may browse/search returns & refund status read-only.
const RETURN_READ_ROLES = [...RETURN_MANAGER_ROLES, 'customer_support_agent'];

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function exactInsensitiveRegex(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

function generateReturnNumber() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `RET-${ymd}-${rand}`;
}

async function buildReturnAccessFilter(req) {
  const role = getEffectiveRole(req);
  if (['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'].includes(role)) {
    return {};
  }
  if (role === 'seller') {
    return { sellerId: req.user._id };
  }
  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim()).filter(Boolean);
    if (states.length === 0) return { _id: null };
    return { sellerState: { $in: states.map(exactInsensitiveRegex) } };
  }
  if (role === 'dpm') {
    const districts = (req.user.assignedDistricts || []).filter((d) => d && d.state && d.district);
    if (districts.length === 0) return { _id: null };
    return {
      $or: districts.map((d) => ({
        sellerState: exactInsensitiveRegex(d.state),
        sellerDistrict: exactInsensitiveRegex(d.district),
      })),
    };
  }
  if (role === 'franchise') {
    const geometry = req.user?.franchiseServiceArea?.geometry;
    const sellers = await User.find({
      roles: 'seller',
      'sellerStoreAddress.latitude': { $ne: null },
      'sellerStoreAddress.longitude': { $ne: null },
    })
      .select('_id sellerStoreAddress.latitude sellerStoreAddress.longitude')
      .lean();
    const sellerIdsInZone = sellers
      .filter((s) =>
        isPointInGeoJsonPolygon(
          Number(s.sellerStoreAddress?.longitude),
          Number(s.sellerStoreAddress?.latitude),
          geometry
        )
      )
      .map((s) => s._id);

    return {
      $or: [
        { franchiseId: req.user._id },
        ...(sellerIdsInZone.length > 0 ? [{ sellerId: { $in: sellerIdsInZone } }] : []),
      ],
    };
  }
  return { _id: null };
}

async function canAccessReturn(req, ret) {
  const role = getEffectiveRole(req);
  if (String(ret.userId?._id || ret.userId) === String(req.user._id) && role === 'customer') {
    return true;
  }
  if (['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'].includes(role)) return true;
  const retSellerId = String(ret.sellerId?._id || ret.sellerId || '');
  if (role === 'seller') return retSellerId === String(req.user._id);
  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim().toLowerCase());
    return Boolean(ret.sellerState && states.includes(String(ret.sellerState).trim().toLowerCase()));
  }
  if (role === 'dpm') {
    const districts = req.user.assignedDistricts || [];
    const sState = String(ret.sellerState || '').trim().toLowerCase();
    const sDist = String(ret.sellerDistrict || '').trim().toLowerCase();
    return districts.some(
      (d) =>
        String(d.state || '').trim().toLowerCase() === sState &&
        String(d.district || '').trim().toLowerCase() === sDist
    );
  }
  if (role === 'franchise') {
    if (String(ret.franchiseId || '') === String(req.user._id)) return true;
    const seller = retSellerId
      ? await User.findById(retSellerId).select('sellerStoreAddress.latitude sellerStoreAddress.longitude').lean()
      : null;
    return isPointInGeoJsonPolygon(
      Number(seller?.sellerStoreAddress?.longitude),
      Number(seller?.sellerStoreAddress?.latitude),
      req.user?.franchiseServiceArea?.geometry
    );
  }
  return false;
}

/**
 * CUSTOMER: POST /api/returns
 * Creates a return request for delivered order items within their return window.
 */
exports.createReturnRequest = async (req, res) => {
  try {
    const { orderId, items = [], returnType = 'refund', reason = '', description = '' } = req.body || {};
    if (!orderId || !mongoose.Types.ObjectId.isValid(String(orderId))) {
      return res.status(400).json({ status: 'error', message: 'Valid orderId is required.' });
    }
    if (!String(reason || '').trim()) {
      return res.status(400).json({ status: 'error', message: 'Please select a reason for return.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Please select at least one item to return.' });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    if (String(order.userId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'You can only request returns for your own orders.' });
    }
    if (order.orderStatus !== 'delivered') {
      return res.status(400).json({ status: 'error', message: 'Returns can only be requested for delivered orders.' });
    }
    if (order.payoutReleasedEarlyAt) {
      return res.status(400).json({
        status: 'error',
        message:
          'This order is no longer eligible for return because the payout was released early by admin.',
      });
    }

    const deliveredEntry = (order.statusHistory || []).find((h) => h.status === 'delivered');
    const deliveredAt = order.deliveredAt || deliveredEntry?.updatedAt || order.updatedAt;
    const now = new Date();

    // Load product records as fallback for older orders that didn't snapshot return fields
    const prodIds = order.items.map((it) => it.productId);
    const prodDocs = await Product.find({ _id: { $in: prodIds } })
      .select('isReturnable returnWindowDays isReplaceable')
      .lean();
    const prodMap = new Map(prodDocs.map((p) => [String(p._id), p]));

    // Check existing non-rejected returns for this order
    const existingReturns = await OrderReturn.find({
      orderId: order._id,
      status: { $ne: 'rejected' },
    }).lean();
    const alreadyReturnedQty = new Map();
    for (const er of existingReturns) {
      for (const ei of er.items || []) {
        const key = `${ei.productId}__${ei.variantId || ''}`;
        alreadyReturnedQty.set(key, (alreadyReturnedQty.get(key) || 0) + Number(ei.quantity || 0));
      }
    }

    const returnItems = [];
    let refundAmount = 0;

    for (const reqIt of items) {
      const orderItem = order.items.find(
        (oi) =>
          String(oi.productId) === String(reqIt.productId) &&
          String(oi.variantId || '') === String(reqIt.variantId || '')
      );
      if (!orderItem) {
        return res.status(400).json({ status: 'error', message: 'Selected item not found in this order.' });
      }

      const prod = prodMap.get(String(orderItem.productId));
      const isReturnable = orderItem.isReturnable !== undefined ? orderItem.isReturnable : (prod ? prod.isReturnable !== false : true);
      const returnWindowDays = orderItem.returnWindowDays !== undefined ? orderItem.returnWindowDays : Number(prod?.returnWindowDays ?? 7);
      const isReplaceable = orderItem.isReplaceable !== undefined ? orderItem.isReplaceable : (prod ? prod.isReplaceable !== false : true);

      if (!isReturnable || returnWindowDays <= 0) {
        return res.status(400).json({
          status: 'error',
          message: `"${orderItem.name}" is not eligible for return.`,
        });
      }

      if (returnType === 'replacement' && !isReplaceable) {
        return res.status(400).json({
          status: 'error',
          message: `"${orderItem.name}" is only eligible for refund, not replacement.`,
        });
      }

      const deadline = new Date(new Date(deliveredAt).getTime() + returnWindowDays * 24 * 60 * 60 * 1000);
      if (now > deadline) {
        return res.status(400).json({
          status: 'error',
          message: `The ${returnWindowDays}-day return window for "${orderItem.name}" has expired.`,
        });
      }

      const key = `${orderItem.productId}__${orderItem.variantId || ''}`;
      const maxReturnableQty = orderItem.quantity - (alreadyReturnedQty.get(key) || 0);
      const qty = Math.max(1, parseInt(reqIt.quantity, 10) || 1);
      if (qty > maxReturnableQty) {
        return res.status(400).json({
          status: 'error',
          message: `Only ${Math.max(0, maxReturnableQty)} unit(s) of "${orderItem.name}" can be returned.`,
        });
      }

      const unitPrice = Math.round((Number(orderItem.lineTotal) / Number(orderItem.quantity)) * 100) / 100;
      const lineTotal = Math.round(unitPrice * qty * 100) / 100;
      refundAmount += lineTotal;

      returnItems.push({
        productId: orderItem.productId,
        name: orderItem.name,
        variantId: orderItem.variantId || null,
        variantName: orderItem.variantName || '',
        image: orderItem.image || '',
        quantity: qty,
        unitPrice,
        lineTotal,
        returnWindowDays,
      });
    }

    const ret = await OrderReturn.create({
      returnNumber: generateReturnNumber(),
      orderId: order._id,
      orderNumber: order.orderNumber,
      userId: req.user._id,
      sellerId: order.sellerId,
      sellerName: order.sellerName,
      sellerState: order.sellerState,
      sellerDistrict: order.sellerDistrict,
      franchiseId: order.franchiseId || null,
      items: returnItems,
      returnType: returnType === 'replacement' ? 'replacement' : 'refund',
      reason: String(reason).trim(),
      description: String(description || '').trim(),
      refundAmount: Math.round(refundAmount * 100) / 100,
      pickupAddress: {
        fullName: order.deliveryAddress?.fullName || '',
        phone: order.deliveryAddress?.phone || '',
        addressLine1: order.deliveryAddress?.addressLine1 || '',
        city: order.deliveryAddress?.city || '',
        district: order.deliveryAddress?.district || '',
        state: order.deliveryAddress?.state || '',
        pincode: order.deliveryAddress?.pincode || '',
      },
      status: 'requested',
      statusHistory: [
        {
          status: 'requested',
          note: `Return requested (${returnType}): ${reason}`,
          updatedBy: req.user._id,
          updatedByRole: 'customer',
          updatedAt: now,
        },
      ],
    });

    // Notify Seller & Franchise
    const targets = [order.sellerId, order.franchiseId].filter(Boolean);
    await sendNotification({
      recipients: targets,
      actorId: req.user._id,
      type: 'return_requested',
      title: `Return Requested: ${ret.returnNumber}`,
      message: `Customer requested a ${ret.returnType} for Order ${order.orderNumber} (₹${ret.refundAmount}).`,
      entityType: 'OrderReturn',
      entityId: ret._id,
      actionUrl: `#admin-return/${ret._id}`,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Return request submitted successfully.',
      data: ret,
    });
  } catch (error) {
    console.error('createReturnRequest Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to submit return request.' });
  }
};

/**
 * CUSTOMER: GET /api/returns/my
 */
exports.getMyReturns = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));
    const filter = { userId: req.user._id };

    const [items, total] = await Promise.all([
      OrderReturn.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      OrderReturn.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error('getMyReturns Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load returns.' });
  }
};

/**
 * MANAGEMENT: GET /api/returns
 */
exports.getReturns = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    if (!RETURN_READ_ROLES.includes(role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden.' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim().toLowerCase();

    const accessFilter = await buildReturnAccessFilter(req);
    const conditions = [];
    if (Object.keys(accessFilter).length > 0) conditions.push(accessFilter);
    if (status && status !== 'all') conditions.push({ status });
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { returnNumber: regex },
          { orderNumber: regex },
          { sellerName: regex },
          { reason: regex },
          { 'items.name': regex },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const [items, total] = await Promise.all([
      OrderReturn.find(filter)
        .populate('userId', 'name email mobile')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      OrderReturn.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error('getReturns Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load return requests.' });
  }
};

/**
 * GET /api/returns/:id
 */
exports.getReturnById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid return ID.' });
    }

    const ret = await OrderReturn.findById(id)
      .populate('userId', 'name email mobile')
      .populate('sellerId', 'name email mobile sellerStoreAddress')
      .populate('orderId', 'orderNumber grandTotal paymentMethod paymentStatus deliveredAt');

    if (!ret) {
      return res.status(404).json({ status: 'error', message: 'Return request not found.' });
    }

    const allowed = await canAccessReturn(req, ret);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to view this return.' });
    }

    return res.status(200).json({ status: 'success', data: ret });
  } catch (error) {
    console.error('getReturnById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve return details.' });
  }
};

/**
 * MANAGEMENT: PATCH /api/returns/:id/status
 */
exports.updateReturnStatus = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    if (!RETURN_MANAGER_ROLES.includes(role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden.' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid return ID.' });
    }

    const ret = await OrderReturn.findById(id);
    if (!ret) {
      return res.status(404).json({ status: 'error', message: 'Return request not found.' });
    }

    const allowed = await canAccessReturn(req, ret);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to update this return.' });
    }

    const nextStatus = String(req.body?.status || '').trim().toLowerCase();
    const valid = ['requested', 'approved', 'rejected', 'picked_up', 'received', 'refunded', 'replaced'];
    if (!valid.includes(nextStatus)) {
      return res.status(400).json({ status: 'error', message: 'Invalid return status.' });
    }

    const note = String(req.body?.note || '').trim();
    if (nextStatus === 'rejected' && !note) {
      return res.status(400).json({ status: 'error', message: 'A rejection reason is required when rejecting a return request.' });
    }
    const statusNote = note || `Return marked as ${nextStatus}`;
    ret.status = nextStatus;
    ret.statusHistory.push({
      status: nextStatus,
      note: statusNote,
      updatedBy: req.user._id,
      updatedByRole: role,
      updatedAt: new Date(),
    });

    // Restore stock once when item is received or refunded
    if (['received', 'refunded'].includes(nextStatus) && !ret.stockRestored) {
      for (const item of ret.items || []) {
        if (item.variantId) {
          await Product.updateOne(
            { _id: item.productId, 'variants._id': item.variantId },
            { $inc: { 'variants.$.stockQuantity': item.quantity } }
          );
        } else {
          await Product.updateOne(
            { _id: item.productId, trackInventory: true },
            { $inc: { stockQuantity: item.quantity } }
          );
        }
      }
      ret.stockRestored = true;
    }

    await ret.save();

    if (nextStatus === 'refunded') {
      await Order.updateOne({ _id: ret.orderId }, { $set: { paymentStatus: 'refunded' } });

      // The seller bears the returned goods value and the FULL shipping charge
      // (instead of only their configured contribution). If the payout was
      // already settled, a recovery entry is raised for admin follow-up.
      try {
        const order = await Order.findById(ret.orderId);
        if (order) {
          await adjustSellerPayoutForReturn({
            order,
            ret,
            actorId: req.user._id,
            actorRole: role,
          });
        }
      } catch (payoutError) {
        console.error('updateReturnStatus payout adjustment error:', payoutError.message);
      }
    }

    await sendNotification({
      recipients: [ret.userId],
      actorId: req.user._id,
      type: 'return_status_updated',
      title: `Return ${ret.returnNumber} ${nextStatus.replace('_', ' ').toUpperCase()}`,
      message: `Your return request ${ret.returnNumber} for Order ${ret.orderNumber} is now ${nextStatus.replace('_', ' ')}. ${statusNote}`,
      entityType: 'OrderReturn',
      entityId: ret._id,
      actionUrl: '#orders',
    });

    return res.status(200).json({
      status: 'success',
      message: `Return updated to ${nextStatus.replace('_', ' ')}.`,
      data: ret,
    });
  } catch (error) {
    console.error('updateReturnStatus Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update return status.' });
  }
};
