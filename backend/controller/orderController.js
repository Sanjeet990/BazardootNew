const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const PaymentGatewayConfig = require('../models/PaymentGatewayConfig');
const SiteSetting = require('../models/SiteSetting');
const WalletTransaction = require('../models/WalletTransaction');
const PaymentEntry = require('../models/PaymentEntry');
const { getGatewayById } = require('../paymentgateways');
const { sendNotification } = require('../utils/notificationService');
const { getGlobalWalletEnabled, isWalletEnabledForUser } = require('../utils/walletHelper');
const { createPaymentRecord } = require('../utils/paymentRecordService');
const {
  ensurePayoutEntriesForOrder,
  cancelPayoutsForOrder,
  handleOrderDelivered,
  syncDeliveryPartnerPayout,
} = require('../utils/payoutService');
const {
  getActiveFranchises,
  findFranchiseForPoint,
  isPointInGeoJsonPolygon,
  resolveShippingForCheckout,
} = require('../utils/shippingResolver');

const ORDER_MANAGER_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'spm',
  'dpm',
  'franchise',
  'seller',
];

// Support agents may browse/search orders read-only (no status updates).
const ORDER_READ_ROLES = [...ORDER_MANAGER_ROLES, 'customer_support_agent'];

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

function generateOrderNumber() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `BD-${ymd}-${rand}`;
}

async function restoreOrderStock(order) {
  for (const item of order.items || []) {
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
}

async function buildOrderAccessFilter(req) {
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
    const stateRegexes = states.map(exactInsensitiveRegex);
    return { sellerState: { $in: stateRegexes } };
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

async function canAccessOrder(req, order) {
  const role = getEffectiveRole(req);
  if (String(order.userId?._id || order.userId) === String(req.user._id) && role === 'customer') {
    return true;
  }
  if (['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'].includes(role)) {
    return true;
  }
  const orderSellerId = String(order.sellerId?._id || order.sellerId || '');
  if (role === 'seller') {
    return orderSellerId === String(req.user._id);
  }
  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim().toLowerCase());
    return Boolean(order.sellerState && states.includes(String(order.sellerState).trim().toLowerCase()));
  }
  if (role === 'dpm') {
    const districts = req.user.assignedDistricts || [];
    const sState = String(order.sellerState || '').trim().toLowerCase();
    const sDist = String(order.sellerDistrict || '').trim().toLowerCase();
    return districts.some(
      (d) =>
        String(d.state || '').trim().toLowerCase() === sState &&
        String(d.district || '').trim().toLowerCase() === sDist
    );
  }
  if (role === 'franchise') {
    if (String(order.franchiseId || '') === String(req.user._id)) return true;
    const seller = orderSellerId
      ? await User.findById(orderSellerId).select('sellerStoreAddress.latitude sellerStoreAddress.longitude').lean()
      : null;
    return isPointInGeoJsonPolygon(
      Number(seller?.sellerStoreAddress?.longitude),
      Number(seller?.sellerStoreAddress?.latitude),
      req.user?.franchiseServiceArea?.geometry
    );
  }
  return false;
}

function normalizeStateName(value) {
  return String(value || '').trim().toLowerCase();
}

function resolveOrderTaxType(sellerState, deliveryState) {
  const seller = normalizeStateName(sellerState);
  const delivery = normalizeStateName(deliveryState);
  // Intra-state when both states are known and same: CGST + SGST.
  // Otherwise treat as inter-state: IGST (also the safe fallback when state is missing).
  if (seller && delivery && seller === delivery) return 'intra_state';
  return 'inter_state';
}

function round2(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function splitGstAmount(gstAmount, gstRate, taxType) {
  const total = round2(gstAmount);
  const rate = Math.max(0, Number(gstRate || 0));
  if (total <= 0 || rate <= 0) {
    return {
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: 0,
      igstAmount: 0,
    };
  }

  if (taxType === 'intra_state') {
    const halfRate = round2(rate / 2);
    const cgstAmount = round2(total / 2);
    const sgstAmount = round2(total - cgstAmount);
    return {
      cgstRate: halfRate,
      cgstAmount,
      sgstRate: halfRate,
      sgstAmount,
      igstRate: 0,
      igstAmount: 0,
    };
  }

  return {
    cgstRate: 0,
    cgstAmount: 0,
    sgstRate: 0,
    sgstAmount: 0,
    igstRate: rate,
    igstAmount: total,
  };
}

/**
 * Validates and calculates item pricing, offers, GST, and platform commission for a seller group.
 */
async function buildCheckoutItems({ sellerId, isQuickOrder, requestedItems, taxType = 'inter_state' }) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    const err = new Error('Cart items are required.');
    err.statusCode = 400;
    throw err;
  }

  const productIds = requestedItems.map((i) => i.productId).filter((id) => mongoose.Types.ObjectId.isValid(String(id)));
  const products = await Product.find({
    _id: { $in: productIds },
    sellerId,
    isApproved: true,
    isActive: true,
  })
    .populate('categoryId', 'name platformCommission')
    .populate('offerId', 'name discountType discountValue startDate endDate isActive')
    .lean();

  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const now = new Date();

  const resolvedItems = [];
  let itemsSubtotal = 0;
  let offerDiscountTotal = 0;
  let gstTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  for (const reqItem of requestedItems) {
    const product = productMap.get(String(reqItem.productId));
    if (!product) {
      const err = new Error('One or more products are unavailable or do not belong to this seller.');
      err.statusCode = 400;
      throw err;
    }

    if (Boolean(product.isQuickProduct) !== Boolean(isQuickOrder)) {
      const err = new Error('Quick products and regular products must be checked out separately.');
      err.statusCode = 400;
      throw err;
    }

    const qty = Math.max(1, parseInt(reqItem.quantity, 10) || 1);
    let variant = null;
    if (reqItem.variantId && product.hasVariants && Array.isArray(product.variants)) {
      variant = product.variants.find((v) => String(v._id) === String(reqItem.variantId)) || null;
      if (!variant) {
        const err = new Error(`Selected variant for "${product.name}" is no longer available.`);
        err.statusCode = 400;
        throw err;
      }
    }

    const availableStock = variant ? Number(variant.stockQuantity || 0) : Number(product.stockQuantity || 0);
    if (product.trackInventory && qty > availableStock) {
      const err = new Error(`Only ${availableStock} unit(s) of "${product.name}" available in stock.`);
      err.statusCode = 400;
      throw err;
    }

    const mrp = variant ? Number(variant.mrp) : Number(product.mrp);
    const sellingPrice = variant ? Number(variant.sellingPrice) : Number(product.sellingPrice);

    let offerDiscount = 0;
    let offerName = '';
    let offerId = null;
    if (
      product.offerId &&
      product.offerId.isActive &&
      new Date(product.offerId.startDate) <= now &&
      new Date(product.offerId.endDate) >= now
    ) {
      offerId = product.offerId._id;
      offerName = product.offerId.name;
      if (product.offerId.discountType === 'flat') {
        offerDiscount = Math.min(sellingPrice, Number(product.offerId.discountValue || 0));
      } else {
        offerDiscount = Math.min(
          sellingPrice,
          Math.round(((sellingPrice * Number(product.offerId.discountValue || 0)) / 100) * 100) / 100
        );
      }
    }

    const unitPriceAfterOffer = Math.max(0, round2(sellingPrice - offerDiscount));
    const gstRate = Number(product.gstRate || 0);
    const unitGst = product.isGstInclusive
      ? round2(unitPriceAfterOffer - unitPriceAfterOffer / (1 + gstRate / 100))
      : round2((unitPriceAfterOffer * gstRate) / 100);
    const unitFinal = product.isGstInclusive
      ? unitPriceAfterOffer
      : round2(unitPriceAfterOffer + unitGst);

    const lineTotal = round2(unitFinal * qty);
    const lineGstAmount = round2(unitGst * qty);
    const taxSplit = splitGstAmount(lineGstAmount, gstRate, taxType);
    const commissionPerUnit = Number(product.categoryId?.platformCommission || 0);

    itemsSubtotal += lineTotal;
    offerDiscountTotal += round2(offerDiscount * qty);
    gstTotal += lineGstAmount;
    cgstTotal += taxSplit.cgstAmount;
    sgstTotal += taxSplit.sgstAmount;
    igstTotal += taxSplit.igstAmount;

    resolvedItems.push({
      productId: product._id,
      categoryId: product.categoryId?._id || product.categoryId,
      name: product.name,
      slug: product.slug,
      sku: variant?.sku || product.sku || '',
      variantId: variant ? String(variant._id) : null,
      variantName: variant ? variant.name : '',
      image: variant?.images?.[0] || variant?.image || product.coverImage || '',
      quantity: qty,
      mrp,
      sellingPrice,
      offerId,
      offerName,
      offerDiscount,
      unitPriceAfterOffer,
      gstRate,
      gstAmount: lineGstAmount,
      cgstRate: taxSplit.cgstRate,
      cgstAmount: taxSplit.cgstAmount,
      sgstRate: taxSplit.sgstRate,
      sgstAmount: taxSplit.sgstAmount,
      igstRate: taxSplit.igstRate,
      igstAmount: taxSplit.igstAmount,
      isGstInclusive: Boolean(product.isGstInclusive),
      lineTotal,
      platformCommissionPerUnit: commissionPerUnit,
      platformCommissionTotal: round2(commissionPerUnit * qty),
      isReturnable: product.isReturnable !== false,
      returnWindowDays: Math.max(0, Number(product.returnWindowDays ?? 7)),
      isReplaceable: product.isReplaceable !== false,
      weight: product.weight || 500,
      weightUnit: product.weightUnit || 'g',
      length: product.length || 15,
      width: product.width || 12,
      height: product.height || 8,
      isFreeShipping: Boolean(product.isFreeShipping),
      sellerShippingContribution: Number(product.sellerShippingContribution ?? product.shippingCharge ?? 0),
    });
  }

  return {
    resolvedItems,
    itemsSubtotal: round2(itemsSubtotal),
    offerDiscountTotal: round2(offerDiscountTotal),
    gstTotal: round2(gstTotal),
    cgstTotal: round2(cgstTotal),
    sgstTotal: round2(sgstTotal),
    igstTotal: round2(igstTotal),
    taxType,
  };
}

/**
 * Validates and applies a coupon code (per docs/offers-coupons.md).
 */
async function resolveCoupon({ couponCode, userId, sellerId, itemsSubtotal, resolvedItems }) {
  const cleanCode = String(couponCode || '').trim().toUpperCase();
  if (!cleanCode) {
    return { couponId: null, couponCode: '', couponDiscount: 0, couponError: '' };
  }

  const coupon = await Coupon.findOne({ code: cleanCode, isActive: true }).lean();
  if (!coupon) {
    return { couponId: null, couponCode: cleanCode, couponDiscount: 0, couponError: 'Invalid or inactive coupon code.' };
  }

  const now = new Date();
  const validFrom = new Date(coupon.validFrom);
  const validTo = new Date(coupon.validTo);
  if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validTo.getTime()) || validFrom > now || validTo < now) {
    return { couponId: null, couponCode: cleanCode, couponDiscount: 0, couponError: 'This coupon is not valid at this time.' };
  }

  // Seller scope: seller-specific coupons apply only to that seller's order.
  if (coupon.sellerId) {
    if (!sellerId || String(coupon.sellerId) !== String(sellerId)) {
      return { couponId: null, couponCode: cleanCode, couponDiscount: 0, couponError: 'This coupon is only valid for the specified seller.' };
    }
  }

  // User scope: specific-user coupons apply only to the assigned user.
  if (coupon.userScope === 'specific') {
    if (!coupon.specificUserId || !userId || String(coupon.specificUserId) !== String(userId)) {
      return { couponId: null, couponCode: cleanCode, couponDiscount: 0, couponError: 'This coupon is not valid for your account.' };
    }
  }

  const minOrderAmount = Math.max(0, Number(coupon.minOrderAmount || 0));
  const maxOrderAmount = Math.max(0, Number(coupon.maxOrderAmount || 0));
  if (minOrderAmount > 0 && itemsSubtotal < minOrderAmount) {
    return {
      couponId: null,
      couponCode: cleanCode,
      couponDiscount: 0,
      couponError: `Minimum order amount of Rs. ${minOrderAmount} is required for this coupon.`,
    };
  }

  if (maxOrderAmount > 0 && itemsSubtotal > maxOrderAmount) {
    return {
      couponId: null,
      couponCode: cleanCode,
      couponDiscount: 0,
      couponError: `This coupon applies only to orders up to Rs. ${maxOrderAmount}.`,
    };
  }

  // Product/category scope: when specific targets are configured, discount applies only to matching items.
  // If no specific products/categories are configured, treat as applicable to all products/categories.
  let eligibleTotal = itemsSubtotal;
  const hasProductTargets = Array.isArray(coupon.productIds) && coupon.productIds.length > 0;
  const hasCategoryTargets = Array.isArray(coupon.categoryIds) && coupon.categoryIds.length > 0;
  const hasSpecificTargets = hasProductTargets || hasCategoryTargets;

  if (coupon.productScope === 'specific' && hasSpecificTargets) {
    const pIds = new Set((coupon.productIds || []).map((id) => String(id)).filter(Boolean));
    const cIds = new Set((coupon.categoryIds || []).map((id) => String(id)).filter(Boolean));

    eligibleTotal = (resolvedItems || [])
      .filter((it) => (pIds.size > 0 && pIds.has(String(it.productId))) || (cIds.size > 0 && cIds.has(String(it.categoryId))))
      .reduce((acc, it) => acc + Number(it.lineTotal || 0), 0);

    if (eligibleTotal <= 0) {
      return {
        couponId: null,
        couponCode: cleanCode,
        couponDiscount: 0,
        couponError: 'This coupon is not applicable to the selected products/categories.',
      };
    }
  } else {
    // No specific product/category restriction: applicable to all products/categories in this seller order.
    eligibleTotal = (resolvedItems || []).reduce((acc, it) => acc + Number(it.lineTotal || 0), 0);
    if (eligibleTotal <= 0) {
      return {
        couponId: null,
        couponCode: cleanCode,
        couponDiscount: 0,
        couponError: 'This coupon is not applicable to the selected items.',
      };
    }
  }

  let discount = 0;
  if (coupon.discountType === 'flat') {
    discount = Math.min(eligibleTotal, Number(coupon.discountValue || 0));
  } else {
    discount = Math.min(
      eligibleTotal,
      Math.round(((eligibleTotal * Number(coupon.discountValue || 0)) / 100) * 100) / 100
    );
  }

  discount = Math.round(discount * 100) / 100;
  if (discount <= 0) {
    return {
      couponId: null,
      couponCode: cleanCode,
      couponDiscount: 0,
      couponError: 'This coupon does not provide a valid discount for this order.',
    };
  }

  return {
    couponId: coupon._id,
    couponCode: coupon.code,
    couponDiscount: discount,
    couponError: '',
  };
}
/**
 * POST /api/orders/checkout-preview
 */
exports.checkoutPreview = async (req, res) => {
  try {
    const { sellerId, isQuickOrder = false, items = [], deliveryAddress = {}, couponCode = '', shippingModeId = '' } = req.body || {};
    if (!sellerId || !mongoose.Types.ObjectId.isValid(String(sellerId))) {
      return res.status(400).json({ status: 'error', message: 'Valid sellerId is required.' });
    }

    const seller = await User.findById(sellerId).select('name sellerStoreAddress').lean();
    if (!seller) {
      return res.status(404).json({ status: 'error', message: 'Seller not found.' });
    }

    const taxType = resolveOrderTaxType(seller.sellerStoreAddress?.state, deliveryAddress?.state);
    const { resolvedItems, itemsSubtotal, offerDiscountTotal, gstTotal, cgstTotal, sgstTotal, igstTotal } = await buildCheckoutItems({
      sellerId,
      isQuickOrder: Boolean(isQuickOrder),
      requestedItems: items,
      taxType,
    });

    const shipping = await resolveShippingForCheckout({
      seller,
      deliveryAddress,
      isQuickOrder: Boolean(isQuickOrder),
      cartItems: resolvedItems,
    });

    const selectedMode =
      shipping.modes.find((m) => String(m._id) === String(shippingModeId)) ||
      shipping.modes[0] ||
      null;

    const couponResult = await resolveCoupon({
      couponCode,
      userId: req.user._id,
      sellerId,
      itemsSubtotal,
      resolvedItems,
    });

    const customerShippingPayable = selectedMode ? selectedMode.customerShippingPayable : 0;
    const grandTotal = Math.max(
      0,
      Math.round((itemsSubtotal - couponResult.couponDiscount + customerShippingPayable) * 100) / 100
    );
    const siteSetting = await SiteSetting.findOne().select('minOrderAmount').lean();
    const minOrderAmount = Math.max(0, Number(siteSetting?.minOrderAmount || 0));

    return res.status(200).json({
      status: 'success',
      data: {
        items: resolvedItems,
        shippingModes: shipping.modes,
        selectedShippingMode: selectedMode,
        coupon: couponResult,
        minOrderAmount,
        summary: {
          itemsSubtotal,
          offerDiscountTotal,
          gstTotal,
          cgstTotal,
          sgstTotal,
          igstTotal,
          taxType,
          couponDiscount: couponResult.couponDiscount,
          totalShippingCharge: selectedMode?.totalShippingCharge || 0,
          sellerShippingContribution: selectedMode?.sellerShippingContribution || 0,
          customerShippingPayable,
          grandTotal,
        },
      },
    });
  } catch (error) {
    console.error('checkoutPreview Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to compute checkout preview.',
    });
  }
};

/**
 * POST /api/orders
 */
exports.createOrder = async (req, res) => {
  try {
    const {
      sellerId,
      isQuickOrder = false,
      items = [],
      deliveryAddress = {},
      couponCode = '',
      shippingModeId = '',
      paymentMethod = 'cod',
    } = req.body || {};

    if (!sellerId || !mongoose.Types.ObjectId.isValid(String(sellerId))) {
      return res.status(400).json({ status: 'error', message: 'Valid sellerId is required.' });
    }
    if (!deliveryAddress?.addressLine1 || !deliveryAddress?.pincode) {
      return res.status(400).json({ status: 'error', message: 'Complete delivery address and pincode are required.' });
    }

    const seller = await User.findById(sellerId).select('name sellerStoreAddress').lean();
    if (!seller) {
      return res.status(404).json({ status: 'error', message: 'Seller not found.' });
    }

    const gwId = String(paymentMethod || '').trim().toLowerCase();
    const isWallet = gwId === 'wallet';
    const gateway = getGatewayById(gwId);
    const pgConfigDoc = await PaymentGatewayConfig.findOne({ gatewayId: gwId }).lean();
    if (!gateway) {
      return res.status(400).json({ status: 'error', message: 'Selected payment method is not available.' });
    }
    if (isWallet) {
      const globalWalletEnabled = await getGlobalWalletEnabled();
      if (!isWalletEnabledForUser(req.user, globalWalletEnabled)) {
        return res.status(403).json({ status: 'error', message: 'Wallet payment is disabled for your account.' });
      }
    } else if (!pgConfigDoc || !pgConfigDoc.isEnabled) {
      return res.status(400).json({ status: 'error', message: 'Selected payment method is not available.' });
    }

    const taxType = resolveOrderTaxType(seller.sellerStoreAddress?.state, deliveryAddress?.state);
    const { resolvedItems, itemsSubtotal, offerDiscountTotal, gstTotal, cgstTotal, sgstTotal, igstTotal } = await buildCheckoutItems({
      sellerId,
      isQuickOrder: Boolean(isQuickOrder),
      requestedItems: items,
      taxType,
    });

    const shipping = await resolveShippingForCheckout({
      seller,
      deliveryAddress,
      isQuickOrder: Boolean(isQuickOrder),
      cartItems: resolvedItems,
    });

    const selectedMode =
      shipping.modes.find((m) => String(m._id) === String(shippingModeId)) ||
      shipping.modes[0] ||
      null;

    if (!selectedMode) {
      return res.status(400).json({
        status: 'error',
        message: isQuickOrder
          ? 'Quick delivery is currently unavailable for this location or store timing.'
          : 'No eligible shipping mode found for this delivery address.',
      });
    }

    const couponResult = await resolveCoupon({
      couponCode,
      userId: req.user._id,
      sellerId,
      itemsSubtotal,
      resolvedItems,
    });
    if (couponCode && couponResult.couponError) {
      return res.status(400).json({ status: 'error', message: couponResult.couponError });
    }

    const customerShippingPayable = selectedMode.customerShippingPayable;
    const grandTotal = Math.max(
      0,
      Math.round((itemsSubtotal - couponResult.couponDiscount + customerShippingPayable) * 100) / 100
    );

    const siteSetting = await SiteSetting.findOne().select('minOrderAmount').lean();
    const minOrderAmount = Math.max(0, Number(siteSetting?.minOrderAmount || 0));
    if (minOrderAmount > 0 && grandTotal < minOrderAmount) {
      return res.status(400).json({
        status: 'error',
        message: `Minimum order amount is ₹${minOrderAmount}. Please add more items to place your order.`,
      });
    }

    const activeFranchises = await getActiveFranchises();
    const sellerFranchise = findFranchiseForPoint(
      seller.sellerStoreAddress?.latitude,
      seller.sellerStoreAddress?.longitude,
      activeFranchises
    );

    const orderNumber = generateOrderNumber();
    const isCod = gwId === 'cod';
    const isInstantPlace = isCod || isWallet;

    let debitedUser = null;
    if (isWallet && grandTotal > 0) {
      debitedUser = await User.findOneAndUpdate(
        { _id: req.user._id, walletBalance: { $gte: grandTotal } },
        { $inc: { walletBalance: -grandTotal } },
        { new: true }
      ).select('walletBalance');
      if (!debitedUser) {
        return res.status(400).json({
          status: 'error',
          message: 'Insufficient wallet balance. Please add balance to continue.',
        });
      }
    }

    const order = await Order.create({
      orderNumber,
      userId: req.user._id,
      sellerId: seller._id,
      sellerName: seller.sellerStoreAddress?.businessName || seller.name,
      sellerState: seller.sellerStoreAddress?.state || '',
      sellerDistrict: seller.sellerStoreAddress?.district || '',
      franchiseId: sellerFranchise?._id || null,
      franchiseName: sellerFranchise?.franchiseServiceArea?.name || sellerFranchise?.name || '',
      isQuickOrder: Boolean(isQuickOrder),
      items: resolvedItems,
      deliveryAddress,
      shippingModeId: selectedMode._id,
      shippingModeName: selectedMode.shippingName,
      shippingScope: selectedMode.scope,
      totalShippingCharge: selectedMode.totalShippingCharge,
      sellerShippingContribution: selectedMode.sellerShippingContribution,
      customerShippingPayable,
      couponId: couponResult.couponId,
      couponCode: couponResult.couponCode,
      couponDiscount: couponResult.couponDiscount,
      itemsSubtotal,
      offerDiscountTotal,
      gstTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      taxType,
      grandTotal,
      paymentMethod: gwId,
      paymentStatus: isWallet ? 'paid' : 'pending',
      orderStatus: isInstantPlace ? 'placed' : 'payment_pending',
      statusHistory: [
        {
          status: isInstantPlace ? 'placed' : 'payment_pending',
          note: isWallet
            ? 'Paid via Bazardoot Wallet; order placed'
            : isCod
            ? 'Order placed by customer'
            : 'Awaiting online payment',
          updatedBy: req.user._id,
          updatedByRole: 'customer',
          updatedAt: new Date(),
        },
      ],
    });

    let paymentResult;
    try {
      const originUrl = req.headers.origin || `${req.protocol}://${req.get('host')}`;
      paymentResult = await gateway.handler.initiatePayment({
        order,
        user: isWallet ? { ...req.user.toObject?.() || req.user, walletBalance: (debitedUser?.walletBalance ?? 0) + grandTotal } : req.user,
        config: pgConfigDoc?.config || {},
        originUrl,
      });
    } catch (pgError) {
      await Order.findByIdAndDelete(order._id);
      if (isWallet && debitedUser) {
        await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: grandTotal } });
      }
      throw pgError;
    }

    order.paymentGatewayOrderId = paymentResult.gatewayOrderId || order.orderNumber;
    order.paymentSessionId = paymentResult.paymentSessionId || '';
    order.paymentDetails = paymentResult.raw || {};
    await order.save();

    if (isWallet && grandTotal > 0) {
      await WalletTransaction.create({
        userId: req.user._id,
        type: 'debit',
        amount: grandTotal,
        balanceAfter: Math.round(Number(debitedUser?.walletBalance ?? 0) * 100) / 100,
        purpose: 'order_payment',
        status: 'completed',
        paymentMethod: 'wallet',
        paymentGatewayOrderId: order.orderNumber,
        orderId: order._id,
        note: `Order payment for ${order.orderNumber}`,
        createdBy: req.user._id,
      });

      // Passbook: money moved from the customer's wallet to the platform.
      // Internal settlement — no external cash came in.
      await createPaymentRecord({
        entryDate: new Date(),
        direction: 'credit',
        settlement: 'wallet',
        channel: 'wallet',
        purpose: 'order_payment',
        source: 'order',
        amount: grandTotal,
        referenceType: 'Order',
        referenceId: order._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: req.user._id,
        userName: req.user.name || order.deliveryAddress?.fullName || '',
        userEmail: req.user.email || '',
        userMobile: req.user.mobile || order.deliveryAddress?.phone || '',
        description: `Order payment received from wallet for ${order.orderNumber}`,
        dedupeKey: `order-payment:${order._id}`,
        createdBy: req.user._id,
      });
    }

    for (const item of resolvedItems) {
      if (item.variantId) {
        await Product.updateOne(
          { _id: item.productId, 'variants._id': item.variantId },
          { $inc: { 'variants.$.stockQuantity': -item.quantity } }
        );
      } else {
        await Product.updateOne(
          { _id: item.productId, trackInventory: true },
          { $inc: { stockQuantity: -item.quantity } }
        );
      }
    }

    // Notify Seller & Franchise immediately for COD / Wallet; online orders notify once payment is verified
    if (isInstantPlace) {
      await notifyOrderRecipients(order, req.user);
    }

    // Create the partner payout envelopes (seller / franchise / delivery partner).
    // These start "In Progress" and become payable after delivery + the return
    // window + 3 day cooling-off period. Idempotent and cluster-safe.
    try {
      await ensurePayoutEntriesForOrder(order, {
        actorId: req.user._id,
        actorRole: 'customer',
      });
    } catch (payoutError) {
      console.error('createOrder payout bootstrap error:', payoutError.message);
    }

    return res.status(201).json({
      status: 'success',
      message: isInstantPlace ? 'Order placed successfully.' : 'Order created. Complete payment to place order.',
      data: {
        order,
        payment: paymentResult,
      },
    });
  } catch (error) {
    console.error('createOrder Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to place order.',
    });
  }
};

async function notifyOrderRecipients(order, actorUser) {
  await sendNotification({
    recipients: [order.sellerId],
    actorId: actorUser?._id || order.userId,
    type: 'order_placed',
    title: `New Order Received: ${order.orderNumber}`,
    message: `${actorUser?.name || order.deliveryAddress?.fullName || 'A customer'} placed a ₹${order.grandTotal} order (${(order.items || []).length} item(s)).`,
    entityType: 'Order',
    entityId: order._id,
    actionUrl: `#admin-order/${order._id}`,
  });

  if (order.franchiseId) {
    await sendNotification({
      recipients: [order.franchiseId],
      actorId: actorUser?._id || order.userId,
      type: 'order_placed_franchise',
      title: `New Order in Your Zone: ${order.orderNumber}`,
      message: `Order ${order.orderNumber} (₹${order.grandTotal}) was placed with ${order.sellerName} in your franchise area.`,
      entityType: 'Order',
      entityId: order._id,
      actionUrl: `#admin-order/${order._id}`,
    });
  }
}

/**
 * POST /api/orders/:id/verify-payment
 */
exports.verifyOrderPayment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    if (String(order.userId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'Unauthorized to verify this order.' });
    }

    const gateway = getGatewayById(order.paymentMethod);
    const pgConfigDoc = await PaymentGatewayConfig.findOne({ gatewayId: order.paymentMethod }).lean();
    if (!gateway) {
      return res.status(400).json({ status: 'error', message: 'Payment gateway module not found.' });
    }

    const verification = await gateway.handler.verifyPayment({
      order,
      config: pgConfigDoc?.config || {},
    });

    const clientReportedFailure = Boolean(req.body?.paymentFailed);
    order.paymentDetails = verification.raw || {};

    if (verification.verified) {
      const wasUnplaced = ['payment_pending', 'failed'].includes(order.orderStatus);
      order.paymentStatus = 'paid';
      if (wasUnplaced) {
        order.orderStatus = 'placed';
        order.statusHistory.push({
          status: 'placed',
          note: 'Online payment verified; order placed',
          updatedBy: req.user._id,
          updatedByRole: 'system',
          updatedAt: new Date(),
        });
      }
      await order.save();

      // Passbook: money received for the order via an online gateway.
      await createPaymentRecord({
        entryDate: new Date(),
        direction: 'credit',
        settlement: order.paymentMethod === 'wallet' ? 'wallet' : 'external',
        channel: order.paymentMethod,
        purpose: 'order_payment',
        source: 'order',
        amount: order.grandTotal,
        referenceType: 'Order',
        referenceId: order._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        userName: order.deliveryAddress?.fullName || req.user?.name || '',
        userEmail: req.user?.email || '',
        userMobile: order.deliveryAddress?.phone || req.user?.mobile || '',
        description: `Order payment received for ${order.orderNumber} (${order.paymentMethod})`,
        dedupeKey: `order-payment:${order._id}`,
        createdBy: req.user?._id || null,
      });

      if (wasUnplaced) {
        await notifyOrderRecipients(order, req.user);
        try {
          await ensurePayoutEntriesForOrder(order, {
            actorId: req.user._id,
            actorRole: 'customer',
          });
        } catch (payoutError) {
          console.error('verifyOrderPayment payout bootstrap error:', payoutError.message);
        }
      }
    } else if (verification.paymentStatus === 'failed' || clientReportedFailure) {
      order.paymentStatus = 'failed';
      if (order.orderStatus !== 'failed') {
        order.orderStatus = 'failed';
        order.statusHistory.push({
          status: 'failed',
          note: verification.failureReason || 'Online payment failed or was cancelled',
          updatedBy: req.user._id,
          updatedByRole: 'system',
          updatedAt: new Date(),
        });
      }
      await order.save();
      try {
        await cancelPayoutsForOrder(order, {
          reason: verification.failureReason || 'Online payment failed',
          actorId: req.user._id,
          actorRole: 'system',
        });
      } catch (payoutError) {
        console.error('verifyOrderPayment payout cancel error:', payoutError.message);
      }
    } else {
      order.paymentStatus = verification.paymentStatus || 'pending';
      await order.save();
    }

    return res.status(200).json({
      status: 'success',
      data: order,
      verified: Boolean(verification.verified),
      paymentStatus: order.paymentStatus,
    });
  } catch (error) {
    console.error('verifyOrderPayment Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to verify payment.',
    });
  }
};

/**
 * POST /api/orders/:id/repay
 * Re-initiates online payment for a failed or payment_pending order.
 */
exports.repayOrder = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    if (String(order.userId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'Unauthorized to repay this order.' });
    }

    if (order.paymentMethod === 'cod') {
      return res.status(400).json({ status: 'error', message: 'COD orders do not require online repayment.' });
    }

    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ status: 'error', message: 'This order is already paid.' });
    }

    if (!['failed', 'payment_pending', 'placed'].includes(order.orderStatus)) {
      return res.status(400).json({
        status: 'error',
        message: `Cannot retry payment when order is ${order.orderStatus}.`,
      });
    }

    const gateway = getGatewayById(order.paymentMethod);
    const pgConfigDoc = await PaymentGatewayConfig.findOne({ gatewayId: order.paymentMethod, isEnabled: true }).lean();
    if (!gateway || !pgConfigDoc) {
      return res.status(400).json({ status: 'error', message: 'Selected payment gateway is not currently enabled.' });
    }

    const retrySuffix = Date.now().toString(36).toUpperCase().slice(-5);
    const gatewayOrderId = `${order.orderNumber}-R${retrySuffix}`;
    const originUrl = req.headers.origin || `${req.protocol}://${req.get('host')}`;

    const paymentResult = await gateway.handler.initiatePayment({
      order,
      user: req.user,
      config: pgConfigDoc.config || {},
      originUrl,
      gatewayOrderId,
    });

    order.paymentGatewayOrderId = paymentResult.gatewayOrderId || gatewayOrderId;
    order.paymentSessionId = paymentResult.paymentSessionId || '';
    order.paymentDetails = paymentResult.raw || {};
    order.paymentStatus = 'pending';
    order.orderStatus = 'payment_pending';
    order.statusHistory.push({
      status: 'payment_pending',
      note: 'Customer initiated payment retry',
      updatedBy: req.user._id,
      updatedByRole: 'customer',
      updatedAt: new Date(),
    });
    await order.save();

    return res.status(200).json({
      status: 'success',
      message: 'Payment session created. Complete payment to place your order.',
      data: {
        order,
        payment: paymentResult,
      },
    });
  } catch (error) {
    console.error('repayOrder Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to initiate repayment.',
    });
  }
};

/**
 * GET /api/orders/my
 */
exports.getMyOrders = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));

    const filter = { userId: req.user._id };
    const [rawItems, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    // Backfill return policy metadata from Product for any older orders missing it
    const allProdIds = [];
    for (const o of rawItems) {
      for (const it of o.items || []) {
        if (it.isReturnable === undefined || it.returnWindowDays === undefined) {
          allProdIds.push(it.productId);
        }
      }
    }
    const prodMap = new Map();
    if (allProdIds.length > 0) {
      const prods = await Product.find({ _id: { $in: allProdIds } })
        .select('isReturnable returnWindowDays isReplaceable')
        .lean();
      for (const p of prods) prodMap.set(String(p._id), p);
    }

    const items = rawItems.map((o) => {
      const deliveredEntry = (o.statusHistory || []).find((h) => h.status === 'delivered');
      const deliveredAt = o.deliveredAt || deliveredEntry?.updatedAt || (o.orderStatus === 'delivered' ? o.updatedAt : null);
      return {
        ...o,
        deliveredAt,
        items: (o.items || []).map((it) => {
          const p = prodMap.get(String(it.productId));
          return {
            ...it,
            isReturnable: it.isReturnable !== undefined ? it.isReturnable : (p ? p.isReturnable !== false : true),
            returnWindowDays: it.returnWindowDays !== undefined ? it.returnWindowDays : Number(p?.returnWindowDays ?? 7),
            isReplaceable: it.isReplaceable !== undefined ? it.isReplaceable : (p ? p.isReplaceable !== false : true),
          };
        }),
      };
    });

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getMyOrders Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load orders.' });
  }
};

/**
 * POST /api/orders/:id/cancel (Customer self-service cancel)
 */
exports.cancelMyOrder = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    if (String(order.userId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'You can only cancel your own orders.' });
    }

    if (!['payment_pending', 'placed', 'confirmed', 'packed'].includes(order.orderStatus)) {
      return res.status(400).json({
        status: 'error',
        message: `Order cannot be cancelled once it is ${order.orderStatus}.`,
      });
    }

    const reason = String(req.body?.note || 'Cancelled by customer').trim();
    order.orderStatus = 'cancelled';
    order.statusHistory.push({
      status: 'cancelled',
      note: reason,
      updatedBy: req.user._id,
      updatedByRole: 'customer',
      updatedAt: new Date(),
    });
    await order.save();
    await restoreOrderStock(order);

    try {
      await cancelPayoutsForOrder(order, {
        reason,
        actorId: req.user._id,
        actorRole: 'customer',
      });
    } catch (payoutError) {
      console.error('cancelMyOrder payout cancel error:', payoutError.message);
    }

    const refundOutcome = await processOrderCancellationRefund({
      order,
      actorUserId: req.user._id,
      reasonPrefix: 'Order cancellation refund',
    });

    const notifyTargets = [order.sellerId, order.franchiseId].filter(Boolean);
    await sendNotification({
      recipients: notifyTargets,
      actorId: req.user._id,
      type: 'order_cancelled',
      title: `Order Cancelled: ${order.orderNumber}`,
      message: `Customer cancelled order ${order.orderNumber}. Reason: ${reason}`,
      entityType: 'Order',
      entityId: order._id,
      actionUrl: `#admin-order/${order._id}`,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Order cancelled successfully.',
      data: order,
    });
  } catch (error) {
    console.error('cancelMyOrder Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to cancel order.' });
  }
};

/**
 * GET /api/orders (Management: paginated + search + filters + role/jurisdiction scoping)
 */
exports.getOrders = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    if (!ORDER_READ_ROLES.includes(role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden.' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const orderStatus = String(req.query.orderStatus || '').trim().toLowerCase();
    const paymentStatus = String(req.query.paymentStatus || '').trim().toLowerCase();
    const isQuickOrder = req.query.isQuickOrder;

    const accessFilter = await buildOrderAccessFilter(req);
    const conditions = [];
    if (Object.keys(accessFilter).length > 0) conditions.push(accessFilter);

    if (orderStatus && orderStatus !== 'all') {
      conditions.push({ orderStatus });
    }
    if (paymentStatus && paymentStatus !== 'all') {
      conditions.push({ paymentStatus });
    }
    if (isQuickOrder === 'true') {
      conditions.push({ isQuickOrder: true });
    } else if (isQuickOrder === 'false') {
      conditions.push({ isQuickOrder: false });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { orderNumber: regex },
          { sellerName: regex },
          { 'deliveryAddress.fullName': regex },
          { 'deliveryAddress.phone': regex },
          { 'deliveryAddress.pincode': regex },
          { 'items.name': regex },
          { couponCode: regex },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [items, total] = await Promise.all([
      Order.find(filter)
        .populate('userId', 'name email mobile')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getOrders Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load orders.' });
  }
};

/**
 * GET /api/orders/:id
 */
exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id)
      .populate('userId', 'name email mobile')
      .populate('sellerId', 'name email mobile sellerStoreAddress')
      .populate('shippingModeId', 'shippingName shippingTime deliveryTime scope')
      .populate('statusHistory.updatedBy', 'name');

    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    const allowed = await canAccessOrder(req, order);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to view this order.' });
    }

    return res.status(200).json({ status: 'success', data: order });
  } catch (error) {
    console.error('getOrderById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve order details.' });
  }
};

/**
 * PATCH /api/orders/:id/status
 * Approve, Reject, or Update order status; appends to timeline and notifies customer.
 */
exports.updateOrderStatus = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    if (!ORDER_MANAGER_ROLES.includes(role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden.' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    const allowed = await canAccessOrder(req, order);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to update this order.' });
    }

    const nextStatus = String(req.body?.orderStatus || '').trim().toLowerCase();
    const validStatuses = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'rejected', 'cancelled', 'failed'];
    if (!validStatuses.includes(nextStatus)) {
      return res.status(400).json({ status: 'error', message: 'Invalid order status.' });
    }

    const prevStatus = String(order.orderStatus || '').trim().toLowerCase();
    const prevPaymentStatus = order.paymentStatus;
    const note = String(req.body?.note || '').trim();

    // Seller-specific order rules:
    // - cannot update payment status
    // - can only set: confirmed, packed, shipped, rejected (reason), failed (reason)
    // - once shipped (in transit), seller can only mark as failed (with reason)
    if (role === 'seller') {
      const sellerAllowedStatuses = ['confirmed', 'packed', 'shipped', 'rejected', 'failed'];
      if (!sellerAllowedStatuses.includes(nextStatus)) {
        return res.status(403).json({
          status: 'error',
          message: 'Sellers can only set order status to Confirmed/Approved, Packed, Shipped, Rejected, or Failed.',
        });
      }
      if (prevStatus === 'shipped' && nextStatus !== 'failed') {
        return res.status(403).json({
          status: 'error',
          message: 'Once an order is in transit (shipped), you can only mark it as Failed with a reason.',
        });
      }
      if (['delivered', 'cancelled', 'rejected', 'failed'].includes(prevStatus)) {
        return res.status(400).json({
          status: 'error',
          message: `Order is already ${prevStatus} and cannot be updated by seller.`,
        });
      }
    }

    if (['rejected', 'cancelled', 'failed'].includes(nextStatus) && !note) {
      return res.status(400).json({
        status: 'error',
        message: `A reason is required when marking an order as ${nextStatus}.`,
      });
    }
    const statusNote = note || `Order marked as ${nextStatus}`;

    // Optional delivery partner assignment / reassignment (doot).
    const previousDeliveryPartnerId = order.deliveryPartnerId;
    let deliveryPartnerChanged = false;
    if (req.body?.deliveryPartnerId !== undefined) {
      if (role === 'seller') {
        const requested = String(req.body.deliveryPartnerId || '').trim();
        const current = String(order.deliveryPartnerId || '').trim();
        if (requested !== current) {
          return res.status(403).json({
            status: 'error',
            message: 'Sellers are not allowed to assign or change the delivery partner.',
          });
        }
      }
      const rawPartnerId = String(req.body.deliveryPartnerId || '').trim();
      if (rawPartnerId) {
        if (!mongoose.Types.ObjectId.isValid(rawPartnerId)) {
          return res.status(400).json({ status: 'error', message: 'Invalid delivery partner ID.' });
        }
        const partner = await User.findOne({ _id: rawPartnerId, roles: 'delivery_partner', isActive: true })
          .select('name')
          .lean();
        if (!partner) {
          return res.status(400).json({
            status: 'error',
            message: 'Selected user is not an active delivery partner.',
          });
        }
        order.deliveryPartnerId = partner._id;
        order.deliveryPartnerName = partner.name || '';
      } else {
        order.deliveryPartnerId = null;
        order.deliveryPartnerName = '';
      }
      deliveryPartnerChanged =
        String(previousDeliveryPartnerId || '') !== String(order.deliveryPartnerId || '');
    }

    order.orderStatus = nextStatus;
    if (nextStatus === 'delivered' && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }
    // Sellers are not allowed to update payment status.
    if (role !== 'seller') {
      if (req.body?.paymentStatus && ['pending', 'paid', 'failed', 'refunded'].includes(req.body.paymentStatus)) {
        order.paymentStatus = req.body.paymentStatus;
      }
    } else if (req.body?.paymentStatus !== undefined && String(req.body.paymentStatus) !== String(prevPaymentStatus)) {
      return res.status(403).json({
        status: 'error',
        message: 'Sellers are not allowed to update payment status.',
      });
    }
    // COD cash is collected on delivery; reflect it immediately.
    if (
      nextStatus === 'delivered' &&
      order.paymentMethod === 'cod' &&
      order.paymentStatus === 'pending'
    ) {
      order.paymentStatus = 'paid';
    }

    order.statusHistory.push({
      status: nextStatus,
      note: statusNote,
      updatedBy: req.user._id,
      updatedByRole: role,
      updatedAt: new Date(),
    });

    await order.save();

    // Passbook: COD cash is only collected when the order is delivered (or an
    // admin explicitly marks the payment as paid). Dedupe keeps this one-time.
    const becamePaid = prevPaymentStatus !== 'paid' && order.paymentStatus === 'paid';
    const codCashCollected = order.paymentMethod === 'cod' && nextStatus === 'delivered';
    if (becamePaid || codCashCollected) {
      await createPaymentRecord({
        entryDate: new Date(),
        direction: 'credit',
        settlement: order.paymentMethod === 'wallet' ? 'wallet' : 'external',
        channel: order.paymentMethod === 'cod' ? 'cash' : order.paymentMethod,
        purpose: 'order_payment',
        source: 'order',
        amount: order.grandTotal,
        referenceType: 'Order',
        referenceId: order._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        userName: order.deliveryAddress?.fullName || '',
        userMobile: order.deliveryAddress?.phone || '',
        description: `Order payment received for ${order.orderNumber}${
          order.paymentMethod === 'cod' ? ' (cash on delivery)' : ''
        }`,
        dedupeKey: `order-payment:${order._id}`,
        createdBy: req.user._id,
      });
    }

    // Partner payout lifecycle (seller / franchise / delivery partner).
    try {
      if (deliveryPartnerChanged) {
        await syncDeliveryPartnerPayout({
          order,
          previousPartnerId: previousDeliveryPartnerId,
          actorId: req.user._id,
          actorRole: role,
        });
      } else if (!['cancelled', 'rejected', 'failed'].includes(nextStatus)) {
        await ensurePayoutEntriesForOrder(order, {
          actorId: req.user._id,
          actorRole: role,
        });
      }

      if (nextStatus === 'delivered') {
        await handleOrderDelivered(order, { actorId: req.user._id, actorRole: role });
        await order.save();
      }

      if (['rejected', 'cancelled', 'failed'].includes(nextStatus)) {
        await cancelPayoutsForOrder(order, {
          reason: statusNote,
          actorId: req.user._id,
          actorRole: role,
        });
      }
    } catch (payoutError) {
      console.error('updateOrderStatus payout hook error:', payoutError.message);
    }

    let refundOutcome = { handled: false };
    if (
      ['rejected', 'cancelled', 'failed'].includes(nextStatus) &&
      !['rejected', 'cancelled', 'failed'].includes(prevStatus)
    ) {
      await restoreOrderStock(order);
      const reasonPrefix =
        nextStatus === 'rejected'
          ? 'Order rejection refund'
          : nextStatus === 'failed'
            ? 'Order failed refund'
            : 'Order cancellation refund';
      refundOutcome = await processOrderCancellationRefund({
        order,
        actorUserId: req.user._id,
        reasonPrefix,
      });
    }

    if (prevPaymentStatus !== 'refunded' && order.paymentStatus === 'refunded' && !refundOutcome?.handled) {
      await sendNotification({
        recipients: [order.userId],
        actorId: req.user._id,
        type: 'order_refunded',
        title: `Refund Confirmed: ${order.orderNumber}`,
        message: `Your payment of ₹${order.grandTotal} for Order ${order.orderNumber} has been marked as refunded.`,
        entityType: 'Order',
        entityId: order._id,
        actionUrl: '#orders',
      });
    }

    // Notify customer on every order status update
    await sendNotification({
      recipients: [order.userId],
      actorId: req.user._id,
      type: 'order_status_updated',
      title: `Order ${order.orderNumber} ${nextStatus.toUpperCase()}`,
      message: `Your order ${order.orderNumber} is now ${nextStatus}. ${statusNote}`,
      entityType: 'Order',
      entityId: order._id,
      actionUrl: '#orders',
    });

    return res.status(200).json({
      status: 'success',
      message: `Order updated to ${nextStatus}.`,
      data: order,
    });
  } catch (error) {
    console.error('updateOrderStatus Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update order status.' });
  }
};

exports.ORDER_MANAGER_ROLES = ORDER_MANAGER_ROLES;

/**
 * Refunds a paid non-COD order immediately into the user's wallet if wallet is enabled for them,
 * or queues a pending `to_pay` entry in Admin Payments -> To Pay if wallet is disabled.
 */
async function processOrderCancellationRefund({ order, actorUserId, reasonPrefix = 'Order cancellation refund' }) {
  try {
    if (!order || order.paymentMethod === 'cod' || order.paymentStatus !== 'paid') {
      return { handled: false };
    }
    const amount = Math.round(Number(order.grandTotal || 0) * 100) / 100;
    if (amount <= 0) return { handled: false };

    const [customer, globalWalletEnabled] = await Promise.all([
      User.findById(order.userId).select('name email mobile walletBalance walletEnabled').lean(),
      getGlobalWalletEnabled(),
    ]);

    if (!customer) return { handled: false };

    if (isWalletEnabledForUser(customer, globalWalletEnabled)) {
      const updatedUser = await User.findByIdAndUpdate(
        customer._id,
        { $inc: { walletBalance: amount } },
        { new: true }
      ).select('walletBalance');

      await WalletTransaction.create({
        userId: customer._id,
        type: 'credit',
        amount,
        balanceAfter: Math.round(Number(updatedUser?.walletBalance || 0) * 100) / 100,
        purpose: 'order_refund',
        status: 'completed',
        paymentMethod: 'wallet',
        paymentGatewayOrderId: order.orderNumber,
        orderId: order._id,
        note: `${reasonPrefix} for ${order.orderNumber}`,
        createdBy: actorUserId || null,
      });

      // Passbook: refund debited from the platform but settled into the
      // customer's wallet, so no external cash physically left the business.
      await createPaymentRecord({
        entryDate: new Date(),
        direction: 'debit',
        settlement: 'wallet',
        channel: 'wallet',
        purpose: 'refund',
        source: 'order',
        amount,
        referenceType: 'Order',
        referenceId: order._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: customer._id,
        userName: customer.name || '',
        userEmail: customer.email || '',
        userMobile: customer.mobile || '',
        description: `${reasonPrefix} for ${order.orderNumber} (refunded to wallet)`,
        dedupeKey: `order-refund:${order._id}`,
        createdBy: actorUserId || null,
      });

      order.paymentStatus = 'refunded';
      await order.save();

      await sendNotification({
        recipients: [customer._id],
        actorId: actorUserId || null,
        type: 'wallet_refund',
        title: `₹${amount} Refunded to Wallet`,
        message: `₹${amount} for Order ${order.orderNumber} has been credited instantly to your Bazardoot Wallet.`,
        entityType: 'Order',
        entityId: order._id,
        actionUrl: '#my-wallet',
      });

      return { handled: true, refundedToWallet: true, amount };
    }

    // Wallet is disabled for this user -> queue in Admin Payments -> To Pay
    const existingEntry = await PaymentEntry.findOne({
      orderId: order._id,
      direction: 'to_pay',
      status: 'pending',
    }).lean();

    if (!existingEntry) {
      await PaymentEntry.create({
        direction: 'to_pay',
        status: 'pending',
        amount,
        orderId: order._id,
        orderNumber: order.orderNumber,
        userId: customer._id,
        userName: customer.name || order.deliveryAddress?.fullName || '',
        userEmail: customer.email || '',
        userMobile: customer.mobile || order.deliveryAddress?.phone || '',
        paymentMethod: order.paymentMethod,
        reason: `${reasonPrefix} for ${order.orderNumber} (wallet disabled)`,
        createdBy: actorUserId || null,
      });

      await sendNotification({
        recipients: [customer._id],
        actorId: actorUserId || null,
        type: 'refund_queued',
        title: `Refund Queued: ₹${amount}`,
        message: `Your refund of ₹${amount} for Order ${order.orderNumber} has been queued for payout by admin.`,
        entityType: 'Order',
        entityId: order._id,
        actionUrl: '#orders',
      });
    }

    return { handled: true, queuedToPay: true, amount };
  } catch (err) {
    console.error('processOrderCancellationRefund Error:', err);
    return { handled: false };
  }
}
