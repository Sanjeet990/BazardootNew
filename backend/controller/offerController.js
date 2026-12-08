const Offer = require('../models/Offer');
const User = require('../models/User');

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

/**
 * GET /api/offers
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getOffers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();

    const filter = {};
    const conditions = [];
    if (getEffectiveRole(req) === 'seller') {
      conditions.push({ $or: [{ scope: 'global' }, { scope: 'seller', sellerId: req.user?._id || null }] });
    }
    if (search) {
      conditions.push({
        $or: [
          { name: { $regex: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
          { description: { $regex: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
        ],
      });
    }
    if (conditions.length > 0) filter.$and = conditions;

    const [items, total] = await Promise.all([
      Offer.find(filter).sort({ createdAt: -1 }),
      Offer.countDocuments(filter),
    ]);

    const start = (page - 1) * limit;
    const paginated = items
      .map((item, index) => ({ ...item.toObject(), sortIndex: start + index }))
      .slice((page - 1) * limit, (page - 1) * limit + limit);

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
    console.error('getOffers Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve offers.',
    });
  }
};

/**
 * GET /api/offers/seller/:sellerId
 * Offers available to a seller: global offers + offers created for that seller.
 */
exports.getSellerOffers = async (req, res) => {
  try {
    const sellerId = req.params.sellerId;
    const now = new Date();
    const seller = await User.findById(sellerId).select('sellerStoreAddress').lean();
    const sellerState = String(seller?.sellerStoreAddress?.state || '').trim();
    const sellerDistrict = String(seller?.sellerStoreAddress?.district || '').trim();

    const scopeConditions = [{ scope: 'global' }, { scope: 'seller', sellerId }];
    if (sellerState) {
      scopeConditions.push({
        scope: 'state',
        state: new RegExp(`^${sellerState.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
    }
    if (sellerState && sellerDistrict) {
      scopeConditions.push({
        scope: 'district',
        state: new RegExp(`^${sellerState.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        district: new RegExp(`^${sellerDistrict.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
    }

    const filter = {
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: scopeConditions,
    };

    const items = await Offer.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      status: 'success',
      data: items,
    });
  } catch (error) {
    console.error('getSellerOffers Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve seller offers.',
    });
  }
};

/**
 * GET /api/offers/:id
 */
exports.getOfferById = async (req, res) => {
  try {
    const { id } = req.params;
    const offer = await Offer.findById(id);

    if (!offer) {
      return res.status(404).json({
        status: 'error',
        message: 'Offer not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: offer,
    });
  } catch (error) {
    console.error('getOfferById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve offer.',
    });
  }
};

/**
 * POST /api/offers
 * Restricted to Super Admin & Admin
 */
exports.createOffer = async (req, res) => {
  try {
    const { name, description, discountType, discountValue, startDate, endDate, scope, state, district, sellerId, sellerName, isActive } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ status: 'error', message: 'Offer name is required.' });
    }
    if (!discountValue || Number(discountValue) <= 0) {
      return res.status(400).json({ status: 'error', message: 'Discount value must be greater than 0.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ status: 'error', message: 'Offer start and end date times are required.' });
    }
    if (end < start) {
      return res.status(400).json({ status: 'error', message: 'Offer end date must be after start date.' });
    }

    const role = getEffectiveRole(req);
    let resolvedScope = scope || 'global';
    let resolvedSellerId = sellerId || null;
    if (role === 'seller') {
      resolvedScope = 'seller';
      resolvedSellerId = req.user?._id || null;
    } else if (role === 'spm' && resolvedScope !== 'state') {
      return res.status(403).json({ status: 'error', message: 'SPM offers must be state scoped.' });
    } else if (role === 'dpm' && resolvedScope !== 'district') {
      return res.status(403).json({ status: 'error', message: 'DPM offers must be district scoped.' });
    }

    const created = await Offer.create({
      name: String(name).trim(),
      description: String(description || '').trim(),
      discountType,
      discountValue: Number(discountValue),
      startDate: start,
      endDate: end,
      scope: resolvedScope,
      state: String(state || ''),
      district: String(district || ''),
      sellerId: resolvedSellerId,
      sellerName: String(sellerName || ''),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Offer created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createOffer Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to create offer.' });
  }
};

/**
 * PUT /api/offers/:id
 * Restricted to Super Admin & Admin
 */
exports.updateOffer = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, discountType, discountValue, startDate, endDate, scope, state, district, sellerId, sellerName, isActive } = req.body;

    const offer = await Offer.findById(id);
    if (!offer) {
      return res.status(404).json({ status: 'error', message: 'Offer not found.' });
    }

    if (name !== undefined) offer.name = String(name).trim();
    if (description !== undefined) offer.description = String(description || '').trim();
    if (discountType !== undefined) offer.discountType = discountType;
    if (discountValue !== undefined) {
      if (Number(discountValue) <= 0) {
        return res.status(400).json({ status: 'error', message: 'Discount value must be greater than 0.' });
      }
      offer.discountValue = Number(discountValue);
    }
    if (startDate !== undefined) offer.startDate = new Date(startDate);
    if (endDate !== undefined) offer.endDate = new Date(endDate);
    if (scope !== undefined) offer.scope = scope;
    if (state !== undefined) offer.state = String(state || '');
    if (district !== undefined) offer.district = String(district || '');
    if (sellerId !== undefined) offer.sellerId = sellerId || null;
    if (sellerName !== undefined) offer.sellerName = String(sellerName || '');
    if (isActive !== undefined) offer.isActive = Boolean(isActive);

    // Zero-trust: sellers can only manage their own seller-scoped offers.
    if (getEffectiveRole(req) === 'seller') {
      offer.scope = 'seller';
      offer.sellerId = req.user?._id || null;
    }

    if (offer.startDate && offer.endDate && offer.endDate < offer.startDate) {
      return res.status(400).json({ status: 'error', message: 'Offer end date must be after start date.' });
    }

    await offer.save();

    return res.status(200).json({
      status: 'success',
      message: 'Offer updated successfully.',
      data: offer,
    });
  } catch (error) {
    console.error('updateOffer Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update offer.' });
  }
};

/**
 * DELETE /api/offers/:id
 * Restricted to Super Admin & Admin
 */
exports.deleteOffer = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Offer.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Offer not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Offer deleted successfully.',
    });
  } catch (error) {
    console.error('deleteOffer Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete offer.' });
  }
};
