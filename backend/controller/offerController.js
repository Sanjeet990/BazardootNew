const Offer = require('../models/Offer');
const User = require('../models/User');
const {
  getRegionalScope,
  buildLocationScopeFragment,
  isUserInRegionalScope,
  locationInScope,
  exactInsensitiveRegex,
} = require('../utils/regionalScope');

/** Seller _ids inside a regional manager's jurisdiction. */
async function getRegionalSellerIds(scope) {
  if (!scope || !scope.isRegionalManager) return null;
  const fragment = buildLocationScopeFragment(scope, 'sellerStoreAddress');
  const sellers = await User.find({ $and: [{ roles: 'seller' }, fragment] })
    .select('_id')
    .lean();
  return sellers.map((s) => s._id);
}

/** Mongo fragment for offers a regional manager may list. */
async function buildRegionalOfferFilter(scope) {
  const or = [{ scope: 'global' }];
  if (scope.role === 'spm') {
    or.push({ scope: 'state', state: { $in: scope.states.map(exactInsensitiveRegex) } });
  } else if (scope.role === 'dpm') {
    for (const d of scope.districts) {
      or.push({
        scope: 'district',
        state: exactInsensitiveRegex(d.state),
        district: exactInsensitiveRegex(d.district),
      });
    }
  }
  const sellerIds = await getRegionalSellerIds(scope);
  if (sellerIds && sellerIds.length > 0) {
    or.push({ scope: 'seller', sellerId: { $in: sellerIds } });
  }
  return { $or: or };
}

async function canRegionalViewOffer(scope, offer) {
  if (!scope || !scope.isRegionalManager) return true;
  if (offer.scope === 'global') return true;
  if (offer.scope === 'state') {
    if (scope.role === 'spm') return locationInScope(scope, offer.state, '');
    // DPM may view a state offer covering their district's state.
    return scope.districts.some((d) => String(d.state).trim().toLowerCase() === String(offer.state || '').trim().toLowerCase());
  }
  if (offer.scope === 'district') {
    return locationInScope(scope, offer.state, offer.district);
  }
  if (offer.scope === 'seller' && offer.sellerId) {
    const seller = await User.findById(offer.sellerId)
      .select('roles sellerStoreAddress')
      .lean();
    return Boolean(seller) && isUserInRegionalScope(scope, seller);
  }
  return false;
}

async function canRegionalManageOffer(scope, offer) {
  if (!scope || !scope.isRegionalManager) return true;
  if (offer.scope === 'state' && scope.role === 'spm') {
    return locationInScope(scope, offer.state, '');
  }
  if (offer.scope === 'district' && scope.role === 'dpm') {
    return locationInScope(scope, offer.state, offer.district);
  }
  if (offer.scope === 'seller' && offer.sellerId) {
    const seller = await User.findById(offer.sellerId)
      .select('roles sellerStoreAddress')
      .lean();
    return Boolean(seller) && isUserInRegionalScope(scope, seller);
  }
  return false;
}

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

function isOfferApplicableToSeller(offer, seller) {
  if (!offer) return false;
  if (!offer.isActive) return false;
  const sellerId = seller?._id ? String(seller._id) : '';
  const sellerState = String(seller?.sellerStoreAddress?.state || '').trim().toLowerCase();
  const sellerDistrict = String(seller?.sellerStoreAddress?.district || '').trim().toLowerCase();
  const offerState = String(offer.state || '').trim().toLowerCase();
  const offerDistrict = String(offer.district || '').trim().toLowerCase();
  const offerSellerId = offer.sellerId ? String(offer.sellerId) : '';

  if (offer.scope === 'global') return true;
  if (offer.scope === 'seller') return Boolean(offerSellerId) && Boolean(sellerId) && offerSellerId === sellerId;
  if (offer.scope === 'state') return Boolean(sellerState) && Boolean(offerState) && offerState === sellerState;
  if (offer.scope === 'district') {
    return (
      Boolean(sellerState && sellerDistrict) &&
      Boolean(offerState && offerDistrict) &&
      offerState === sellerState &&
      offerDistrict === sellerDistrict
    );
  }
  return false;
}

async function detachIneligibleProductsForOffer(offer) {
  if (!offer?._id) return;
  const Product = require('../models/Product');

  if (!offer.isActive) {
    await Product.updateMany({ offerId: offer._id }, { $set: { offerId: null } });
    return;
  }

  // Global active offers remain eligible for any seller.
  if (offer.scope === 'global') return;

  const products = await Product.find({ offerId: offer._id }).select('_id sellerId').lean();
  if (!products.length) return;

  const sellerIds = [...new Set(products.map((p) => String(p.sellerId)).filter(Boolean))];
  const sellers = await User.find({ _id: { $in: sellerIds } }).select('sellerStoreAddress').lean();
  const sellerMap = new Map(sellers.map((s) => [String(s._id), s]));

  const toDetach = [];
  for (const product of products) {
    const seller = sellerMap.get(String(product.sellerId));
    if (!isOfferApplicableToSeller(offer, seller)) {
      toDetach.push(product._id);
    }
  }

  if (toDetach.length > 0) {
    await Product.updateMany({ _id: { $in: toDetach } }, { $set: { offerId: null } });
  }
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
    } else {
      const scope = getRegionalScope(req);
      if (scope.isRegionalManager) {
        conditions.push(await buildRegionalOfferFilter(scope));
      }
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
 * GET /api/offers/lookup/sellers?search=
 * Lightweight seller search for offer form (returns minimal fields).
 */
exports.lookupOfferSellers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = { roles: 'seller' };

    // Regional managers only pick sellers from their own state/district.
    const scope = getRegionalScope(req);
    if (scope.isRegionalManager) {
      const fragment = buildLocationScopeFragment(scope, 'sellerStoreAddress');
      return res.status(200).json({
        status: 'success',
        data: await (async () => {
          const scoped = await User.find({ $and: [{ roles: 'seller' }, fragment] })
            .select('name email mobile sellerStoreAddress.businessName sellerStoreAddress.state sellerStoreAddress.district isActive')
            .sort({ name: 1 })
            .limit(200)
            .lean();
          const filtered = search
            ? scoped.filter((s) =>
                [s.name, s.email, s.mobile, s.sellerStoreAddress?.businessName]
                  .filter(Boolean)
                  .some((v) => String(v).toLowerCase().includes(search.toLowerCase()))
              )
            : scoped;
          return filtered.slice(0, 20).map((s) => ({
            _id: s._id,
            name: s.name || '',
            email: s.email || '',
            mobile: s.mobile || '',
            businessName: s?.sellerStoreAddress?.businessName || '',
            isActive: Boolean(s.isActive),
          }));
        })(),
      });
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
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
    console.error('lookupOfferSellers Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to search sellers.' });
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
    const seller = await User.findById(sellerId).select('roles sellerStoreAddress').lean();

    const scope = getRegionalScope(req);
    if (scope.isRegionalManager && (!seller || !isUserInRegionalScope(scope, seller))) {
      return res.status(403).json({ status: 'error', message: 'This seller is outside your assigned area.' });
    }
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
    const offer = await Offer.findById(id).populate(
      'sellerId',
      'name email mobile sellerStoreAddress.businessName'
    );

    if (!offer) {
      return res.status(404).json({
        status: 'error',
        message: 'Offer not found.',
      });
    }

    const scope = getRegionalScope(req);
    if (!(await canRegionalViewOffer(scope, offer))) {
      return res.status(403).json({
        status: 'error',
        message: 'This offer is outside your assigned area.',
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

    // The offer's state/district must lie inside the manager's jurisdiction.
    if (role === 'spm' || role === 'dpm') {
      const scope = getRegionalScope(req);
      if (!locationInScope(scope, state, district)) {
        return res.status(403).json({
          status: 'error',
          message:
            role === 'dpm'
              ? 'DPM offers must target one of your assigned districts.'
              : 'SPM offers must target one of your assigned states.',
        });
      }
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

    // Regional managers may only edit offers inside their jurisdiction.
    const regionalScope = getRegionalScope(req);
    if (regionalScope.isRegionalManager && !(await canRegionalManageOffer(regionalScope, offer))) {
      return res.status(403).json({
        status: 'error',
        message: 'This offer is outside your assigned area and cannot be edited.',
      });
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

    // Regional managers cannot move an offer outside their jurisdiction:
    // resulting scope/state/district must still be theirs (or a seller offer
    // targeting a seller inside their region).
    if (regionalScope.isRegionalManager) {
      const requiredScope = regionalScope.role === 'spm' ? 'state' : 'district';
      if (offer.scope === 'seller') {
        const seller = offer.sellerId
          ? await User.findById(offer.sellerId).select('roles sellerStoreAddress').lean()
          : null;
        if (!seller || !isUserInRegionalScope(regionalScope, seller)) {
          return res.status(403).json({
            status: 'error',
            message: 'Seller-scoped offers must target a seller in your assigned area.',
          });
        }
      } else if (offer.scope !== requiredScope || !locationInScope(regionalScope, offer.state, offer.district)) {
        return res.status(403).json({
          status: 'error',
          message:
            regionalScope.role === 'dpm'
              ? 'DPM offers must remain district scoped to your assigned districts.'
              : 'SPM offers must remain state scoped to your assigned states.',
        });
      }
    }

    if (offer.startDate && offer.endDate && offer.endDate < offer.startDate) {
      return res.status(400).json({ status: 'error', message: 'Offer end date must be after start date.' });
    }

    await offer.save();
    await detachIneligibleProductsForOffer(offer);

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

    const existing = await Offer.findById(id);
    if (!existing) {
      return res.status(404).json({ status: 'error', message: 'Offer not found.' });
    }
    const scope = getRegionalScope(req);
    if (scope.isRegionalManager && !(await canRegionalManageOffer(scope, existing))) {
      return res.status(403).json({
        status: 'error',
        message: 'This offer is outside your assigned area and cannot be deleted.',
      });
    }

    const deleted = await Offer.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Offer not found.' });
    }

    const Product = require('../models/Product');
    await Product.updateMany({ offerId: deleted._id }, { $set: { offerId: null } });

    return res.status(200).json({
      status: 'success',
      message: 'Offer deleted successfully.',
    });
  } catch (error) {
    console.error('deleteOffer Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete offer.' });
  }
};
