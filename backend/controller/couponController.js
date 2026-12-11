const Coupon = require('../models/Coupon');
const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

/**
 * GET /api/coupons
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getCoupons = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();

    const filter = {};
    const conditions = [];
    if (getEffectiveRole(req) === 'seller') {
      conditions.push({ $or: [{ sellerId: null }, { sellerId: req.user?._id || null }] });
    }
    if (search) {
      conditions.push({
        $or: [
          { code: { $regex: new RegExp(escapeRegex(search), 'i') } },
          { description: { $regex: new RegExp(escapeRegex(search), 'i') } },
        ],
      });
    }
    if (conditions.length > 0) filter.$and = conditions;

    const start = (page - 1) * limit;
    const items = await Coupon.find(filter).sort({ createdAt: -1 });
    const paginated = items
      .map((item, index) => ({ ...item.toObject(), sortIndex: start + index }))
      .slice((page - 1) * limit, (page - 1) * limit + limit);
    const total = await Coupon.countDocuments(filter);

    return res.status(200).json({
      status: 'success',
      data: paginated,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getCoupons Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve coupons.' });
  }
};

/**
 * GET /api/coupons/lookup/sellers?search=
 * Lightweight seller search for coupon form (returns minimal fields).
 */
exports.lookupCouponSellers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = { roles: 'seller' };

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { mobile: regex },
        { 'sellerStoreAddress.businessName': regex },
      ];
    }

    const sellers = await User.find(filter)
      .select('name email mobile sellerStoreAddress.businessName isActive')
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: sellers.map((s) => ({
        _id: s._id,
        name: s.name || '',
        email: s.email || '',
        mobile: s.mobile || '',
        businessName: s?.sellerStoreAddress?.businessName || '',
        isActive: Boolean(s.isActive),
      })),
    });
  } catch (error) {
    console.error('lookupCouponSellers Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to search sellers.' });
  }
};

/**
 * GET /api/coupons/lookup/users?search=
 * Lightweight user search for coupon "specific user" selection (returns minimal fields).
 */
exports.lookupCouponUsers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    if (!search) {
      return res.status(200).json({ status: 'success', data: [] });
    }

    const regex = new RegExp(escapeRegex(search), 'i');
    const users = await User.find({
      $or: [{ name: regex }, { email: regex }, { mobile: regex }],
    })
      .select('name email mobile isActive roles')
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: users.map((u) => ({
        _id: u._id,
        name: u.name || '',
        email: u.email || '',
        mobile: u.mobile || '',
        isActive: Boolean(u.isActive),
        roles: Array.isArray(u.roles) ? u.roles : [],
      })),
    });
  } catch (error) {
    console.error('lookupCouponUsers Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to search users.' });
  }
};

/**
 * GET /api/coupons/lookup/products?search=
 * Lightweight product search for coupon form.
 */
exports.lookupCouponProducts = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    if (!search) {
      return res.status(200).json({ status: 'success', data: [] });
    }
    const regex = new RegExp(escapeRegex(search), 'i');
    const products = await Product.find({
      $or: [{ name: regex }, { sku: regex }, { brand: regex }, { slug: regex }],
    })
      .select('name sku brand sellingPrice isActive approvalStatus isApproved')
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: products.map((p) => ({
        _id: p._id,
        name: p.name || '',
        sku: p.sku || '',
        brand: p.brand || '',
        sellingPrice: p.sellingPrice ?? null,
        isActive: Boolean(p.isActive),
        approvalStatus: p.approvalStatus || (p.isApproved ? 'approved' : 'pending'),
      })),
    });
  } catch (error) {
    console.error('lookupCouponProducts Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to search products.' });
  }
};

/**
 * GET /api/coupons/lookup/categories?search=
 * Lightweight category search for coupon form.
 */
exports.lookupCouponCategories = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = {};
    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }
    const categories = await Category.find(filter)
      .select('name isActive')
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: categories.map((c) => ({
        _id: c._id,
        name: c.name || '',
        isActive: Boolean(c.isActive),
      })),
    });
  } catch (error) {
    console.error('lookupCouponCategories Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to search categories.' });
  }
};

/**
 * GET /api/coupons/seller/:sellerId
 * Coupons available to a seller: admin-created coupons (sellerId null) + seller-specific coupons.
 */
exports.getSellerCoupons = async (req, res) => {
  try {
    const sellerId = req.params.sellerId;
    const now = new Date();
    const filter = {
      isActive: true,
      validFrom: { $lte: now },
      validTo: { $gte: now },
      $or: [{ sellerId: null }, { sellerId: sellerId }],
    };

    const items = await Coupon.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      status: 'success',
      data: items,
    });
  } catch (error) {
    console.error('getSellerCoupons Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve seller coupons.' });
  }
};

/**
 * GET /api/coupons/:id
 */
exports.getCouponById = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await Coupon.findById(id)
      .populate('specificUserId', 'name email mobile')
      .populate('sellerId', 'name email mobile sellerStoreAddress.businessName');

    if (!coupon) {
      return res.status(404).json({ status: 'error', message: 'Coupon not found.' });
    }

    return res.status(200).json({ status: 'success', data: coupon });
  } catch (error) {
    console.error('getCouponById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve coupon.' });
  }
};

/**
 * POST /api/coupons
 * Restricted to Super Admin & Admin (global coupons) — seller self-serve handled via seller endpoints
 */
exports.createCoupon = async (req, res) => {
  try {
    const { code, description, discountType, discountValue, minOrderAmount, maxOrderAmount, validFrom, validTo, userScope, specificUserId, productScope, productIds, categoryIds, sellerId, sellerName, isActive } = req.body;

    if (!code || !String(code).trim()) {
      return res.status(400).json({ status: 'error', message: 'Coupon code is required.' });
    }
    if (!discountValue || Number(discountValue) <= 0) {
      return res.status(400).json({ status: 'error', message: 'Discount value must be greater than 0.' });
    }

    const validFromDate = new Date(validFrom);
    const validToDate = new Date(validTo);
    if (Number.isNaN(validFromDate.getTime()) || Number.isNaN(validToDate.getTime())) {
      return res.status(400).json({ status: 'error', message: 'Coupon valid from and valid to date times are required.' });
    }
    if (validToDate < validFromDate) {
      return res.status(400).json({ status: 'error', message: 'Coupon valid to date must be after valid from date.' });
    }

    const role = getEffectiveRole(req);
    const resolvedSellerId = role === 'seller' ? req.user?._id || null : sellerId || null;
    const created = await Coupon.create({
      code: String(code).trim().toUpperCase(),
      description: String(description || '').trim(),
      discountType,
      discountValue: Number(discountValue),
      minOrderAmount: Number(minOrderAmount) || 0,
      maxOrderAmount: Number(maxOrderAmount) || 0,
      validFrom: validFromDate,
      validTo: validToDate,
      userScope: userScope || 'all',
      specificUserId: userScope === 'specific' ? specificUserId || null : null,
      productScope: productScope || 'all',
      productIds: Array.isArray(productIds) ? productIds : [],
      categoryIds: Array.isArray(categoryIds) ? categoryIds : [],
      sellerId: resolvedSellerId,
      sellerName: String(sellerName || ''),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Coupon created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createCoupon Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to create coupon.' });
  }
};

/**
 * PUT /api/coupons/:id
 * Restricted to Super Admin & Admin
 */
exports.updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const { code, description, discountType, discountValue, minOrderAmount, maxOrderAmount, validFrom, validTo, userScope, specificUserId, productScope, productIds, categoryIds, sellerId, sellerName, isActive } = req.body;

    const coupon = await Coupon.findById(id);
    if (!coupon) {
      return res.status(404).json({ status: 'error', message: 'Coupon not found.' });
    }

    if (code !== undefined) coupon.code = String(code).trim().toUpperCase();
    if (description !== undefined) coupon.description = String(description || '').trim();
    if (discountType !== undefined) coupon.discountType = discountType;
    if (discountValue !== undefined) {
      if (Number(discountValue) <= 0) {
        return res.status(400).json({ status: 'error', message: 'Discount value must be greater than 0.' });
      }
      coupon.discountValue = Number(discountValue);
    }
    if (minOrderAmount !== undefined) coupon.minOrderAmount = Number(minOrderAmount) || 0;
    if (maxOrderAmount !== undefined) coupon.maxOrderAmount = Number(maxOrderAmount) || 0;
    if (validFrom !== undefined) coupon.validFrom = new Date(validFrom);
    if (validTo !== undefined) coupon.validTo = new Date(validTo);
    if (userScope !== undefined) coupon.userScope = userScope;
    if (specificUserId !== undefined) coupon.specificUserId = userScope === 'specific' ? specificUserId || null : null;
    if (productScope !== undefined) coupon.productScope = productScope;
    if (productIds !== undefined) coupon.productIds = Array.isArray(productIds) ? productIds : [];
    if (categoryIds !== undefined) coupon.categoryIds = Array.isArray(categoryIds) ? categoryIds : [];
    if (sellerId !== undefined) coupon.sellerId = sellerId || null;
    if (sellerName !== undefined) coupon.sellerName = String(sellerName || '');
    if (isActive !== undefined) coupon.isActive = Boolean(isActive);

    // Zero-trust: sellers can only manage their own seller-scoped coupons.
    if (getEffectiveRole(req) === 'seller') {
      coupon.sellerId = req.user?._id || null;
    }

    if (coupon.validFrom && coupon.validTo && coupon.validTo < coupon.validFrom) {
      return res.status(400).json({ status: 'error', message: 'Coupon valid to date must be after valid from date.' });
    }

    await coupon.save();

    return res.status(200).json({
      status: 'success',
      message: 'Coupon updated successfully.',
      data: coupon,
    });
  } catch (error) {
    console.error('updateCoupon Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update coupon.' });
  }
};

/**
 * DELETE /api/coupons/:id
 * Restricted to Super Admin & Admin
 */
exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Coupon.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Coupon not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Coupon deleted successfully.',
    });
  } catch (error) {
    console.error('deleteCoupon Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete coupon.' });
  }
};
