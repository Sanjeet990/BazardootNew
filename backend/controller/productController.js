const mongoose = require('mongoose');
const Product = require('../models/Product');
const User = require('../models/User');
const Category = require('../models/Category');
const GstSlab = require('../models/GstSlab');
const Offer = require('../models/Offer');
const Unit = require('../models/Unit');
const { getActiveFranchises, isQuickAvailableForUser } = require('../utils/shippingResolver');

const APPROVER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'];
const PRODUCT_MANAGER_ROLES = [...APPROVER_ROLES, 'seller'];

function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isOfferValid(offer) {
  if (!offer || !offer.isActive) return false;
  const now = new Date();
  const start = offer.startDate ? new Date(offer.startDate) : null;
  const end = offer.endDate ? new Date(offer.endDate) : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return Number(offer.discountValue) > 0;
}

function computeOfferPrice(sellingPrice, offer) {
  const price = Number(sellingPrice) || 0;
  if (!isOfferValid(offer)) {
    return { offerApplied: false, offerPrice: price, offerDiscountAmount: 0 };
  }
  const value = Number(offer.discountValue) || 0;
  let discount = offer.discountType === 'percent' ? (price * value) / 100 : value;
  discount = Math.max(0, Math.min(price, discount));
  const offerPrice = Math.max(0, Math.round((price - discount) * 100) / 100);
  return { offerApplied: discount > 0, offerPrice, offerDiscountAmount: Math.round(discount * 100) / 100 };
}

function applyOfferToProduct(product) {
  const p = product && typeof product.toObject === 'function' ? product.toObject() : { ...(product || {}) };
  const offer = p.offerId && typeof p.offerId === 'object' && !Array.isArray(p.offerId) ? p.offerId : null;
  const basePrice = Number(p.sellingPrice) || 0;
  const { offerApplied, offerPrice, offerDiscountAmount } = computeOfferPrice(basePrice, offer);
  p.offerApplied = offerApplied;
  p.offerPrice = offerPrice;
  p.offerDiscountAmount = offerDiscountAmount;
  p.effectivePrice = offerApplied ? offerPrice : basePrice;

  // Also apply to variants (if present) using the same offer
  if (Array.isArray(p.variants)) {
    p.variants = p.variants.map((v) => {
      const vv = { ...(v || {}) };
      const vBase = Number(vv.sellingPrice) || 0;
      const vCalc = computeOfferPrice(vBase, offer);
      vv.offerApplied = vCalc.offerApplied;
      vv.offerPrice = vCalc.offerPrice;
      vv.offerDiscountAmount = vCalc.offerDiscountAmount;
      vv.effectivePrice = vCalc.offerApplied ? vCalc.offerPrice : vBase;
      return vv;
    });
  }
  return p;
}

function applyOfferToProducts(items) {
  return (Array.isArray(items) ? items : []).map(applyOfferToProduct);
}

function exactInsensitiveRegex(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

function slugify(value) {
  return (
    String(value || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'product'
  );
}

async function generateUniqueSlug(baseSlug, excludeId = null) {
  const cleanBase = slugify(baseSlug);
  let candidate = cleanBase;
  let counter = 1;
  while (true) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const existing = await Product.findOne(query).select('_id').lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${cleanBase}-${counter}`;
  }
}

/**
 * Ray-casting point-in-polygon check for GeoJSON Polygon coordinates.
 * Point: [lng, lat]. Ring: [[lng, lat], ...]
 */
function isPointInRing(lng, lat, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = Number(ring[i][0]);
    const yi = Number(ring[i][1]);
    const xj = Number(ring[j][0]);
    const yj = Number(ring[j][1]);
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isPointInGeoJsonPolygon(lng, lat, geometry) {
  if (!geometry || geometry.type !== 'Polygon' || !Array.isArray(geometry.coordinates)) {
    return false;
  }
  const outerRing = geometry.coordinates[0];
  if (!isPointInRing(lng, lat, outerRing)) return false;
  // Check holes (if any)
  for (let i = 1; i < geometry.coordinates.length; i += 1) {
    if (isPointInRing(lng, lat, geometry.coordinates[i])) return false;
  }
  return true;
}

/**
 * Checks whether a seller's store coordinates fall inside any active franchise's marked serviceable area.
 */
async function checkSellerInActiveFranchise(seller, activeFranchisesCache = null) {
  const lat = Number(seller?.sellerStoreAddress?.latitude);
  const lng = Number(seller?.sellerStoreAddress?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return { eligible: false, franchiseName: '' };
  }

  const franchises =
    activeFranchisesCache ||
    (await User.find({
      roles: 'franchise',
      isActive: true,
      'franchiseServiceArea.geometry.coordinates.0.3': { $exists: true },
    })
      .select('name franchiseServiceArea')
      .lean());

  for (const fr of franchises) {
    if (isPointInGeoJsonPolygon(lng, lat, fr.franchiseServiceArea?.geometry)) {
      return {
        eligible: true,
        franchiseName: fr.franchiseServiceArea?.name || fr.name || 'Local Franchise',
      };
    }
  }
  return { eligible: false, franchiseName: '' };
}

/**
 * Returns a MongoDB filter for Sellers that the current user is allowed to manage.
 */
function buildSellerScopeFilter(req) {
  const role = getEffectiveRole(req);
  if (['super_admin', 'admin', 'customer_support_manager'].includes(role)) {
    return { roles: 'seller' };
  }
  if (role === 'seller') {
    return { _id: req.user._id };
  }
  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim()).filter(Boolean);
    if (states.length === 0) return { _id: null };
    return {
      roles: 'seller',
      'sellerStoreAddress.state': { $in: states.map(exactInsensitiveRegex) },
    };
  }
  if (role === 'dpm') {
    const districts = (req.user.assignedDistricts || []).filter((d) => d && d.state && d.district);
    if (districts.length === 0) return { _id: null };
    return {
      roles: 'seller',
      $or: districts.map((d) => ({
        'sellerStoreAddress.state': exactInsensitiveRegex(d.state),
        'sellerStoreAddress.district': exactInsensitiveRegex(d.district),
      })),
    };
  }
  return { _id: null };
}

/**
 * Returns a MongoDB filter for Products that the current user is allowed to view/manage.
 */
async function buildProductAccessFilter(req) {
  const role = getEffectiveRole(req);
  if (['super_admin', 'admin', 'customer_support_manager'].includes(role)) {
    return {};
  }
  if (role === 'seller') {
    return { sellerId: req.user._id };
  }
  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim()).filter(Boolean);
    if (states.length === 0) return { _id: null };
    const stateRegexes = states.map(exactInsensitiveRegex);
    const sellers = await User.find({
      roles: 'seller',
      'sellerStoreAddress.state': { $in: stateRegexes },
    })
      .select('_id')
      .lean();
    const sellerIds = sellers.map((s) => s._id);
    return {
      $or: [
        { sellerState: { $in: stateRegexes } },
        ...(sellerIds.length > 0 ? [{ sellerId: { $in: sellerIds } }] : []),
      ],
    };
  }
  if (role === 'dpm') {
    const districts = (req.user.assignedDistricts || []).filter((d) => d && d.state && d.district);
    if (districts.length === 0) return { _id: null };
    const sellers = await User.find({
      roles: 'seller',
      $or: districts.map((d) => ({
        'sellerStoreAddress.state': exactInsensitiveRegex(d.state),
        'sellerStoreAddress.district': exactInsensitiveRegex(d.district),
      })),
    })
      .select('_id')
      .lean();
    const sellerIds = sellers.map((s) => s._id);
    return {
      $or: [
        ...districts.map((d) => ({
          sellerState: exactInsensitiveRegex(d.state),
          sellerDistrict: exactInsensitiveRegex(d.district),
        })),
        ...(sellerIds.length > 0 ? [{ sellerId: { $in: sellerIds } }] : []),
      ],
    };
  }
  return { _id: null };
}

/**
 * Verifies whether the current user can access/manage a specific product.
 */
async function canAccessProduct(req, product) {
  const role = getEffectiveRole(req);
  if (['super_admin', 'admin', 'customer_support_manager'].includes(role)) {
    return true;
  }
  const prodSellerId = String(product.sellerId?._id || product.sellerId || '');
  if (role === 'seller') {
    return prodSellerId === String(req.user._id);
  }
  const seller = prodSellerId
    ? await User.findById(prodSellerId).select('sellerStoreAddress').lean()
    : null;
  const effState = String(seller?.sellerStoreAddress?.state || product.sellerState || '').trim().toLowerCase();
  const effDistrict = String(seller?.sellerStoreAddress?.district || product.sellerDistrict || '').trim().toLowerCase();

  if (role === 'spm') {
    const states = (req.user.assignedStates || []).map((s) => String(s).trim().toLowerCase());
    return Boolean(effState && states.includes(effState));
  }
  if (role === 'dpm') {
    const districts = req.user.assignedDistricts || [];
    return districts.some(
      (d) =>
        String(d.state || '').trim().toLowerCase() === effState &&
        String(d.district || '').trim().toLowerCase() === effDistrict
    );
  }
  return false;
}

/**
 * Validates and resolves references (seller, category, gstSlab, offer, unit, quick eligibility).
 */
async function resolveAndValidateReferences(req, body, existingProduct = null) {
  const role = getEffectiveRole(req);

  // 1. Seller
  let targetSellerId = role === 'seller' ? req.user._id : body.sellerId || existingProduct?.sellerId;
  if (!targetSellerId || !mongoose.Types.ObjectId.isValid(String(targetSellerId))) {
    const err = new Error('Please select a valid seller.');
    err.statusCode = 400;
    throw err;
  }
  const seller = await User.findById(targetSellerId).select('name roles sellerStoreAddress');
  if (!seller || !seller.roles.includes('seller')) {
    const err = new Error('Selected user is not a valid seller.');
    err.statusCode = 400;
    throw err;
  }

  const sellerState = String(seller.sellerStoreAddress?.state || '').trim();
  const sellerDistrict = String(seller.sellerStoreAddress?.district || '').trim();
  const sellerName = String(seller.sellerStoreAddress?.businessName || seller.name || '').trim();

  if (role === 'spm') {
    const allowedStates = (req.user.assignedStates || []).map((s) => String(s).trim().toLowerCase());
    if (!sellerState || !allowedStates.includes(sellerState.toLowerCase())) {
      const err = new Error('You can only manage products for sellers in your assigned state(s).');
      err.statusCode = 403;
      throw err;
    }
  } else if (role === 'dpm') {
    const allowedDistricts = req.user.assignedDistricts || [];
    const match = allowedDistricts.some(
      (d) =>
        String(d.state || '').trim().toLowerCase() === sellerState.toLowerCase() &&
        String(d.district || '').trim().toLowerCase() === sellerDistrict.toLowerCase()
    );
    if (!match) {
      const err = new Error('You can only manage products for sellers in your assigned district(s).');
      err.statusCode = 403;
      throw err;
    }
  }

  // Quick Product eligibility check (Zero Trust)
  const quickCheck = await checkSellerInActiveFranchise(seller);
  const requestedQuick = body.isQuickProduct !== undefined ? Boolean(body.isQuickProduct) : Boolean(existingProduct?.isQuickProduct);
  if (requestedQuick && !quickCheck.eligible) {
    const err = new Error('We do not have a franchise at your location for quick products.');
    err.statusCode = 400;
    throw err;
  }

  // 2. Category
  const catId = body.categoryId !== undefined ? body.categoryId : existingProduct?.categoryId;
  if (!catId || !mongoose.Types.ObjectId.isValid(String(catId))) {
    const err = new Error('Please select a valid primary category.');
    err.statusCode = 400;
    throw err;
  }
  const category = await Category.findById(catId);
  if (!category) {
    const err = new Error('Selected category was not found.');
    err.statusCode = 400;
    throw err;
  }

  // 3. Sub-categories
  let subCategoryIds = existingProduct?.subCategoryIds || [];
  if (Array.isArray(body.subCategoryIds)) {
    subCategoryIds = body.subCategoryIds.filter((id) => mongoose.Types.ObjectId.isValid(String(id)));
  }

  // 4. GST Slab
  let gstSlabId = existingProduct?.gstSlab || null;
  let gstRate = existingProduct?.gstRate || 0;
  if (body.gstSlab !== undefined) {
    if (!body.gstSlab) {
      gstSlabId = null;
      gstRate = Number(body.gstRate || 0);
    } else {
      if (!mongoose.Types.ObjectId.isValid(String(body.gstSlab))) {
        const err = new Error('Invalid GST slab selected.');
        err.statusCode = 400;
        throw err;
      }
      const slab = await GstSlab.findById(body.gstSlab);
      if (!slab) {
        const err = new Error('Selected GST slab not found.');
        err.statusCode = 400;
        throw err;
      }
      gstSlabId = slab._id;
      gstRate = slab.rate;
    }
  }

  // 5. Offer validation (per docs/offers-coupons.md)
  let offerId = existingProduct?.offerId || null;
  if (body.offerId !== undefined) {
    if (!body.offerId) {
      offerId = null;
    } else {
      if (!mongoose.Types.ObjectId.isValid(String(body.offerId))) {
        const err = new Error('Invalid offer selected.');
        err.statusCode = 400;
        throw err;
      }
      const offer = await Offer.findById(body.offerId);
      if (!offer || !offer.isActive) {
        const err = new Error('Selected offer is not active.');
        err.statusCode = 400;
        throw err;
      }
      const now = new Date();
      if (offer.startDate > now || offer.endDate < now) {
        const err = new Error('Selected offer is outside its validity window.');
        err.statusCode = 400;
        throw err;
      }
      const offerValidForSeller =
        offer.scope === 'global' ||
        (offer.scope === 'seller' && String(offer.sellerId) === String(seller._id)) ||
        (offer.scope === 'state' && sellerState && offer.state.toLowerCase() === sellerState.toLowerCase()) ||
        (offer.scope === 'district' &&
          sellerState &&
          sellerDistrict &&
          offer.state.toLowerCase() === sellerState.toLowerCase() &&
          offer.district.toLowerCase() === sellerDistrict.toLowerCase());

      if (!offerValidForSeller) {
        const err = new Error('Selected offer is not applicable to this seller or jurisdiction.');
        err.statusCode = 400;
        throw err;
      }
      offerId = offer._id;
    }
  }

  // 6. Unit
  let unitId = existingProduct?.unitId || null;
  if (body.unitId !== undefined) {
    if (!body.unitId) {
      unitId = null;
    } else if (mongoose.Types.ObjectId.isValid(String(body.unitId))) {
      const unit = await Unit.findById(body.unitId);
      if (unit) unitId = unit._id;
    }
  }

  return {
    sellerId: seller._id,
    sellerName,
    sellerState,
    sellerDistrict,
    isQuickProduct: quickCheck.eligible ? requestedQuick : false,
    categoryId: category._id,
    subCategoryIds,
    gstSlab: gstSlabId,
    gstRate,
    offerId,
    unitId,
  };
}

/**
 * PUBLIC STOREFRONT: GET /api/products/storefront/categories
 */
exports.getStorefrontCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .select('name description coverImage icon parents')
      .sort({ createdAt: 1 })
      .lean();
    return res.status(200).json({ status: 'success', data: categories });
  } catch (error) {
    console.error('getStorefrontCategories Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve storefront categories.' });
  }
};

/**
 * PUBLIC STOREFRONT: GET /api/products/storefront
 * Lists approved, active products for customers.
 * Supports search, filters, and distance-based ordering (nearest first) when lat/lng are provided.
 */
exports.getStorefrontProducts = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const categoryId = String(req.query.categoryId || '').trim();
    const sellerId = String(req.query.sellerId || '').trim();
    const brand = String(req.query.brand || '').trim();
    const isQuickProduct = req.query.isQuickProduct === 'true';
    const inStock = req.query.inStock === 'true';
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    const sort = String(req.query.sort || '').trim();
    const lat = Number(req.query.lat ?? req.query.latitude);
    const lng = Number(req.query.lng ?? req.query.longitude);
    const hasLocation = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

    const conditions = [{ isApproved: true, isActive: true }];

    // Quick products are ONLY shown while store is open AND both seller & user are inside a valid franchise geofence
    const [activeFranchises, quickSellerIds] = await Promise.all([
      getActiveFranchises(),
      Product.distinct('sellerId', { isApproved: true, isActive: true, isQuickProduct: true }),
    ]);
    let eligibleQuickSellerIds = [];
    if (quickSellerIds.length > 0 && hasLocation) {
      const quickSellers = await User.find({ _id: { $in: quickSellerIds } })
        .select('sellerStoreAddress')
        .lean();
      eligibleQuickSellerIds = quickSellers
        .filter((s) => isQuickAvailableForUser(s, lat, lng, activeFranchises))
        .map((s) => s._id);
    }

    if (isQuickProduct) {
      conditions.push({ isQuickProduct: true, sellerId: { $in: eligibleQuickSellerIds } });
    } else {
      conditions.push({
        $or: [
          { isQuickProduct: { $ne: true } },
          { isQuickProduct: true, sellerId: { $in: eligibleQuickSellerIds } },
        ],
      });
    }

    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      conditions.push({ $or: [{ categoryId: new mongoose.Types.ObjectId(categoryId) }, { subCategoryIds: new mongoose.Types.ObjectId(categoryId) }] });
    }
    if (sellerId && mongoose.Types.ObjectId.isValid(sellerId)) {
      conditions.push({ sellerId: new mongoose.Types.ObjectId(sellerId) });
    }
    if (inStock) {
      conditions.push({ stockQuantity: { $gt: 0 } });
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [{ name: regex }, { brand: regex }, { shortDescription: regex }, { tags: regex }, { sku: regex }],
      });
    }
    if (brand) {
      conditions.push({ brand: new RegExp('^' + escapeRegex(brand) + '$', 'i') });
    }
    if (Number.isFinite(minPrice) && minPrice >= 0) {
      conditions.push({ sellingPrice: { $gte: minPrice } });
    }
    if (Number.isFinite(maxPrice) && maxPrice >= 0) {
      conditions.push({ sellingPrice: { ...(Number.isFinite(minPrice) && minPrice >= 0 ? { $gte: minPrice } : {}), $lte: maxPrice } });
    }

    const match = { $and: conditions };

    // Sort: default to distance when location is known (nearest first), else featured/newest.
    let sortStage;
    if (sort === 'price_asc') sortStage = { sellingPrice: 1, createdAt: -1 };
    else if (sort === 'price_desc') sortStage = { sellingPrice: -1, createdAt: -1 };
    else if (sort === 'newest') sortStage = { createdAt: -1 };
    else if (sort === 'featured') sortStage = { isFeatured: -1, createdAt: -1 };
    else if (hasLocation) sortStage = { distanceKm: 1, isFeatured: -1, createdAt: -1 };
    else sortStage = { isFeatured: -1, createdAt: -1 };

    const pipeline = [
      { $match: match },
      { $lookup: { from: 'users', localField: 'sellerId', foreignField: '_id', as: 'seller' } },
      { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'categories', localField: 'categoryId', foreignField: '_id', as: 'categoryDoc' } },
      { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'gstslabs', localField: 'gstSlab', foreignField: '_id', as: 'gstSlabDoc' } },
      { $unwind: { path: '$gstSlabDoc', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'units', localField: 'unitId', foreignField: '_id', as: 'unitDoc' } },
      { $unwind: { path: '$unitDoc', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'offers', localField: 'offerId', foreignField: '_id', as: 'offerDoc' } },
      { $unwind: { path: '$offerDoc', preserveNullAndEmptyArrays: true } },
      { $addFields: { sellerLat: '$seller.sellerStoreAddress.latitude', sellerLng: '$seller.sellerStoreAddress.longitude' } },
    ];

    if (hasLocation) {
      pipeline.push({
        $addFields: {
          distanceKm: {
            $let: {
              vars: { lat2: '$sellerLat', lng2: '$sellerLng' },
              in: {
                $cond: [
                  { $and: [{ $ne: ['$$lat2', null] }, { $ne: ['$$lng2', null] }, { $ne: ['$$lat2', ''] }, { $ne: ['$$lng2', ''] }] },
                  {
                    $multiply: [
                      6371,
                      {
                        $acos: {
                          $min: [1, { $max: [-1, { $add: [
                            { $multiply: [{ $sin: { $degreesToRadians: lat } }, { $sin: { $degreesToRadians: { $toDouble: '$$lat2' } } }] },
                            { $multiply: [{ $cos: { $degreesToRadians: lat } }, { $cos: { $degreesToRadians: { $toDouble: '$$lat2' } } }, { $cos: { $degreesToRadians: { $subtract: [{ $toDouble: '$$lng2' }, lng] } } }] },
                          ] }] }],
                        },
                      },
                    ],
                  },
                  null,
                ],
              },
            },
          },
        },
      });
      if (sortStage.distanceKm === 1) {
        pipeline.push({ $addFields: { _distanceSort: { $ifNull: ['$distanceKm', 999999] } } });
        sortStage = { _distanceSort: 1, isFeatured: -1, createdAt: -1 };
      }
    } else {
      pipeline.push({ $addFields: { distanceKm: null } });
    }

    pipeline.push({
      $addFields: {
        categoryId: { _id: '$categoryDoc._id', name: '$categoryDoc.name' },
        gstSlab: { _id: '$gstSlabDoc._id', label: '$gstSlabDoc.label', rate: '$gstSlabDoc.rate' },
        unitId: { _id: '$unitDoc._id', unitName: '$unitDoc.unitName', symbol: '$unitDoc.symbol' },
        offerId: { $cond: [{ $ifNull: ['$offerDoc._id', false] }, { _id: '$offerDoc._id', name: '$offerDoc.name', discountType: '$offerDoc.discountType', discountValue: '$offerDoc.discountValue', startDate: '$offerDoc.startDate', endDate: '$offerDoc.endDate', isActive: '$offerDoc.isActive' }, null] },
        sellerId: { _id: '$seller._id', name: '$seller.name', sellerStoreAddress: { businessName: '$seller.sellerStoreAddress.businessName', city: '$seller.sellerStoreAddress.city', district: '$seller.sellerStoreAddress.district', state: '$seller.sellerStoreAddress.state' } },
      },
    });

    pipeline.push({ $project: { seller: 0, categoryDoc: 0, gstSlabDoc: 0, unitDoc: 0, offerDoc: 0, sellerLat: 0, sellerLng: 0, _distanceSort: 0 } });
    pipeline.push({ $sort: sortStage });

    const facetPipeline = [
      ...pipeline,
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          totalCount: [{ $count: 'count' }],
          brands: [
            { $match: { brand: { $nin: [null, ''] } } },
            { $group: { _id: '$brand' } },
            { $sort: { _id: 1 } },
            { $limit: 50 },
          ],
          priceRange: [
            { $group: { _id: null, minPrice: { $min: '$sellingPrice' }, maxPrice: { $max: '$sellingPrice' } } },
          ],
        },
      },
    ];

    const [result] = await Product.aggregate(facetPipeline);
    const items = result?.items || [];
    const total = result?.totalCount?.[0]?.count || 0;
    const brands = (result?.brands || []).map((b) => b._id).filter(Boolean);
    const priceRange = result?.priceRange?.[0] || { minPrice: 0, maxPrice: 0 };

    return res.status(200).json({
      status: 'success',
      data: applyOfferToProducts(items),
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
      filters: {
        brands,
        priceRange: { min: priceRange.minPrice || 0, max: priceRange.maxPrice || 0 },
        applied: { search, categoryId, brand, minPrice: Number.isFinite(minPrice) ? minPrice : null, maxPrice: Number.isFinite(maxPrice) ? maxPrice : null, isQuickProduct, inStock, sort: sort || (hasLocation ? 'distance' : 'featured') },
        locationApplied: hasLocation,
      },
    });
  } catch (error) {
    console.error('getStorefrontProducts Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load storefront products.' });
  }
};

/**
 * PUBLIC STOREFRONT: GET /api/products/storefront/seller/:sellerId
 */
exports.getStorefrontSellerById = async (req, res) => {
  try {
    const { sellerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(sellerId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid seller ID.' });
    }

    const seller = await User.findOne({ _id: sellerId, roles: 'seller', isActive: true })
      .select('name sellerStoreAddress.businessName sellerStoreAddress.city sellerStoreAddress.district sellerStoreAddress.state sellerStoreAddress.pincode sellerStoreAddress.storeTiming')
      .lean();

    if (!seller) {
      return res.status(404).json({ status: 'error', message: 'Seller store not found.' });
    }

    const productCount = await Product.countDocuments({
      sellerId,
      isApproved: true,
      isActive: true,
    });

    return res.status(200).json({
      status: 'success',
      data: { ...seller, productCount },
    });
  } catch (error) {
    console.error('getStorefrontSellerById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load seller store.' });
  }
};

/**
 * PUBLIC STOREFRONT: GET /api/products/storefront/:id
 */
exports.getStorefrontProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id, isApproved: true, isActive: true }
      : { slug: id, isApproved: true, isActive: true };

    const product = await Product.findOne(query)
      .populate('categoryId', 'name')
      .populate('subCategoryIds', 'name')
      .populate('gstSlab', 'label rate')
      .populate('unitId', 'unitName symbol')
      .populate('offerId', 'name discountType discountValue startDate endDate isActive')
      .populate('sellerId', 'name sellerStoreAddress.businessName sellerStoreAddress.city sellerStoreAddress.district sellerStoreAddress.state');

    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    return res.status(200).json({ status: 'success', data: applyOfferToProduct(product) });
  } catch (error) {
    console.error('getStorefrontProductById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load product details.' });
  }
};

/**
 * PUBLIC STOREFRONT: GET /api/products/storefront/:id/recommendations
 * Returns Related Products (same category) and You May Also View (other approved products).
 */
exports.getStorefrontRecommendations = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id, isApproved: true, isActive: true }
      : { slug: id, isApproved: true, isActive: true };

    const product = await Product.findOne(query).select('_id categoryId').lean();
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const relatedProducts = await Product.find({
      _id: { $ne: product._id },
      categoryId: product.categoryId,
      isApproved: true,
      isActive: true,
    })
      .populate('categoryId', 'name')
      .populate('offerId', 'name discountType discountValue startDate endDate isActive')
      .populate('sellerId', 'name sellerStoreAddress.businessName')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(4)
      .lean();

    const excludeIds = [product._id, ...relatedProducts.map((p) => p._id)];

    const youMayAlsoView = await Product.find({
      _id: { $nin: excludeIds },
      isApproved: true,
      isActive: true,
    })
      .populate('categoryId', 'name')
      .populate('offerId', 'name discountType discountValue startDate endDate isActive')
      .populate('sellerId', 'name sellerStoreAddress.businessName')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(4)
      .lean();

    return res.status(200).json({
      status: 'success',
      data: { relatedProducts: applyOfferToProducts(relatedProducts), youMayAlsoView: applyOfferToProducts(youMayAlsoView) },
    });
  } catch (error) {
    console.error('getStorefrontRecommendations Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load recommendations.' });
  }
};

/**
 * GET /api/products/sellers
 * Returns sellers the current user is allowed to see/assign products to,
 * annotated with `isQuickEligible` (whether seller coordinates fall inside any active franchise polygon).
 */
exports.getProductSellers = async (req, res) => {
  try {
    const filter = buildSellerScopeFilter(req);
    const search = String(req.query.search || '').trim();
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { name: regex },
            { email: regex },
            { mobile: regex },
            { 'sellerStoreAddress.businessName': regex },
            { 'sellerStoreAddress.state': regex },
            { 'sellerStoreAddress.district': regex },
          ],
        },
      ];
    }

    const [sellers, activeFranchises] = await Promise.all([
      User.find(filter)
        .select('name email mobile sellerStoreAddress isActive')
        .sort({ name: 1 })
        .limit(200)
        .lean(),
      User.find({
        roles: 'franchise',
        isActive: true,
        'franchiseServiceArea.geometry.coordinates.0.3': { $exists: true },
      })
        .select('name franchiseServiceArea')
        .lean(),
    ]);

    const enriched = await Promise.all(
      sellers.map(async (s) => {
        const quick = await checkSellerInActiveFranchise(s, activeFranchises);
        return {
          ...s,
          isQuickEligible: quick.eligible,
          quickFranchiseName: quick.franchiseName,
        };
      })
    );

    return res.status(200).json({
      status: 'success',
      data: enriched,
    });
  } catch (error) {
    console.error('getProductSellers Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve sellers.',
    });
  }
};

/**
 * GET /api/products
 * Paginated list of products scoped by role & jurisdiction.
 */
exports.getProducts = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const approvalStatus = String(req.query.approvalStatus || '').trim().toLowerCase();
    const categoryId = String(req.query.categoryId || '').trim();
    const sellerId = String(req.query.sellerId || '').trim();

    const accessFilter = await buildProductAccessFilter(req);
    const conditions = [];
    if (Object.keys(accessFilter).length > 0) {
      conditions.push(accessFilter);
    }

    if (approvalStatus === 'approved') {
      conditions.push({ isApproved: true });
    } else if (approvalStatus === 'pending') {
      conditions.push({ isApproved: false });
    }

    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      conditions.push({ categoryId });
    }

    if (sellerId && mongoose.Types.ObjectId.isValid(sellerId)) {
      conditions.push({ sellerId });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { name: regex },
          { sku: regex },
          { brand: regex },
          { sellerName: regex },
          { sellerState: regex },
          { sellerDistrict: regex },
          { hsnCode: regex },
          { tags: regex },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [items, total] = await Promise.all([
      Product.find(filter)
        .populate('sellerId', 'name email mobile sellerStoreAddress')
        .populate('categoryId', 'name platformCommission gstSlab')
        .populate('gstSlab', 'label rate')
        .populate('unitId', 'unitName symbol')
        .populate('offerId', 'name discountType discountValue startDate endDate isActive')
        .populate('approvedBy', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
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
    console.error('getProducts Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve products.',
    });
  }
};

/**
 * GET /api/products/:id
 */
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(id)
      .populate('sellerId', 'name email mobile sellerStoreAddress')
      .populate('categoryId', 'name platformCommission gstSlab')
      .populate('subCategoryIds', 'name')
      .populate('gstSlab', 'label rate')
      .populate('offerId', 'name discountType discountValue startDate endDate scope isActive')
      .populate('unitId', 'unitName symbol')
      .populate('approvedBy', 'name email');

    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const allowed = await canAccessProduct(req, product);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to view this product.' });
    }

    return res.status(200).json({
      status: 'success',
      data: product,
    });
  } catch (error) {
    console.error('getProductById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve product.',
    });
  }
};

/**
 * POST /api/products
 */
exports.createProduct = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    const body = req.body || {};

    if (!body.name || !String(body.name).trim()) {
      return res.status(400).json({ status: 'error', message: 'Product name is required.' });
    }

    const mrp = Number(body.mrp);
    const sellingPrice = Number(body.sellingPrice);
    if (!Number.isFinite(mrp) || mrp < 0) {
      return res.status(400).json({ status: 'error', message: 'Valid MRP is required.' });
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      return res.status(400).json({ status: 'error', message: 'Valid selling price is required.' });
    }
    if (sellingPrice > mrp) {
      return res.status(400).json({ status: 'error', message: 'Selling price cannot exceed MRP.' });
    }

    const refs = await resolveAndValidateReferences(req, body);
    const slug = await generateUniqueSlug(body.slug || body.name);

    const computedDiscount = mrp > 0 ? Math.round(((mrp - sellingPrice) / mrp) * 10000) / 100 : 0;
    const isApprover = APPROVER_ROLES.includes(role);
    const initialApproved = isApprover ? Boolean(body.isApproved) : false;

    const product = await Product.create({
      ...refs,
      name: String(body.name).trim(),
      slug,
      sku: String(body.sku || '').trim().toUpperCase(),
      barcode: String(body.barcode || '').trim(),
      brand: String(body.brand || '').trim(),
      manufacturer: String(body.manufacturer || '').trim(),
      modelNumber: String(body.modelNumber || '').trim(),
      shortDescription: String(body.shortDescription || '').trim(),
      description: String(body.description || '').trim(),
      highlights: Array.isArray(body.highlights) ? body.highlights.map((h) => String(h).trim()).filter(Boolean) : [],
      tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      coverImage: String(body.coverImage || '').trim(),
      images: Array.isArray(body.images) ? body.images.map((img) => String(img).trim()).filter(Boolean) : [],
      videoUrl: String(body.videoUrl || '').trim(),
      mrp,
      sellingPrice,
      costPrice: Math.max(0, Number(body.costPrice) || 0),
      discountPercent: body.discountPercent !== undefined ? Number(body.discountPercent) : computedDiscount,
      isGstInclusive: body.isGstInclusive !== undefined ? Boolean(body.isGstInclusive) : true,
      hsnCode: String(body.hsnCode || '').trim(),
      unitValue: Math.max(0, Number(body.unitValue) || 1),
      stockQuantity: Math.max(0, Number(body.stockQuantity) || 0),
      lowStockThreshold: Math.max(0, Number(body.lowStockThreshold) || 5),
      trackInventory: body.trackInventory !== undefined ? Boolean(body.trackInventory) : true,
      minOrderQuantity: Math.max(1, parseInt(body.minOrderQuantity, 10) || 1),
      maxOrderQuantity: Math.max(0, parseInt(body.maxOrderQuantity, 10) || 0),
      hasVariants: Boolean(body.hasVariants),
      variants: Array.isArray(body.variants) ? body.variants : [],
      specifications: Array.isArray(body.specifications)
        ? body.specifications.filter((s) => s && s.key && s.value)
        : [],
      weight: Math.max(0, Number(body.weight) || 500),
      weightUnit: body.weightUnit === 'kg' ? 'kg' : 'g',
      length: Math.max(0, Number(body.length) || 15),
      width: Math.max(0, Number(body.width) || 12),
      height: Math.max(0, Number(body.height) || 8),
      isFreeShipping: Boolean(body.isFreeShipping),
      sellerShippingContribution: Math.max(0, Number(body.sellerShippingContribution ?? body.shippingCharge) || 0),
      shippingCharge: Math.max(0, Number(body.sellerShippingContribution ?? body.shippingCharge) || 0),
      countryOfOrigin: String(body.countryOfOrigin || 'India').trim(),
      isReturnable: body.isReturnable !== undefined ? Boolean(body.isReturnable) : true,
      returnWindowDays: Math.max(0, parseInt(body.returnWindowDays, 10) || 7),
      isReplaceable: body.isReplaceable !== undefined ? Boolean(body.isReplaceable) : true,
      warrantyPeriod: String(body.warrantyPeriod || '').trim(),
      manufacturingDate: body.manufacturingDate ? new Date(body.manufacturingDate) : null,
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
      fssaiLicenseNo: String(body.fssaiLicenseNo || '').trim(),
      isFragile: Boolean(body.isFragile),
      requiresPrescription: Boolean(body.requiresPrescription),
      isFeatured: isApprover ? Boolean(body.isFeatured) : false,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      isApproved: initialApproved,
      approvedBy: initialApproved ? req.user._id : null,
      approvedAt: initialApproved ? new Date() : null,
      approvalNote: isApprover ? String(body.approvalNote || '').trim() : '',
      metaTitle: String(body.metaTitle || '').trim(),
      metaDescription: String(body.metaDescription || '').trim(),
      metaKeywords: String(body.metaKeywords || '').trim(),
    });

    return res.status(201).json({
      status: 'success',
      message: 'Product created successfully.',
      data: product,
    });
  } catch (error) {
    console.error('createProduct Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to create product.',
    });
  }
};

/**
 * PUT /api/products/:id
 */
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const allowed = await canAccessProduct(req, product);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to update this product.' });
    }

    const role = getEffectiveRole(req);
    const body = req.body || {};

    const mrp = body.mrp !== undefined ? Number(body.mrp) : product.mrp;
    const sellingPrice = body.sellingPrice !== undefined ? Number(body.sellingPrice) : product.sellingPrice;
    if (!Number.isFinite(mrp) || mrp < 0) {
      return res.status(400).json({ status: 'error', message: 'Valid MRP is required.' });
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      return res.status(400).json({ status: 'error', message: 'Valid selling price is required.' });
    }
    if (sellingPrice > mrp) {
      return res.status(400).json({ status: 'error', message: 'Selling price cannot exceed MRP.' });
    }

    const refs = await resolveAndValidateReferences(req, body, product);
    Object.assign(product, refs);

    if (body.name !== undefined) {
      const cleanName = String(body.name).trim();
      if (!cleanName) {
        return res.status(400).json({ status: 'error', message: 'Product name cannot be empty.' });
      }
      product.name = cleanName;
    }

    if (body.slug !== undefined && String(body.slug).trim()) {
      product.slug = await generateUniqueSlug(body.slug, product._id);
    }

    const stringFields = [
      'barcode',
      'brand',
      'manufacturer',
      'modelNumber',
      'shortDescription',
      'description',
      'coverImage',
      'videoUrl',
      'hsnCode',
      'countryOfOrigin',
      'warrantyPeriod',
      'fssaiLicenseNo',
      'metaTitle',
      'metaDescription',
      'metaKeywords',
    ];
    for (const field of stringFields) {
      if (body[field] !== undefined) {
        product[field] = String(body[field] || '').trim();
      }
    }

    if (body.sku !== undefined) {
      product.sku = String(body.sku || '').trim().toUpperCase();
    }
    if (Array.isArray(body.highlights)) {
      product.highlights = body.highlights.map((h) => String(h).trim()).filter(Boolean);
    }
    if (Array.isArray(body.tags)) {
      product.tags = body.tags.map((t) => String(t).trim()).filter(Boolean);
    }
    if (Array.isArray(body.images)) {
      product.images = body.images.map((img) => String(img).trim()).filter(Boolean);
    }

    product.mrp = mrp;
    product.sellingPrice = sellingPrice;
    if (body.costPrice !== undefined) product.costPrice = Math.max(0, Number(body.costPrice) || 0);
    product.discountPercent =
      body.discountPercent !== undefined
        ? Number(body.discountPercent)
        : mrp > 0
          ? Math.round(((mrp - sellingPrice) / mrp) * 10000) / 100
          : 0;

    if (body.isGstInclusive !== undefined) product.isGstInclusive = Boolean(body.isGstInclusive);
    if (body.unitValue !== undefined) product.unitValue = Math.max(0, Number(body.unitValue) || 1);
    if (body.stockQuantity !== undefined) product.stockQuantity = Math.max(0, Number(body.stockQuantity) || 0);
    if (body.lowStockThreshold !== undefined) product.lowStockThreshold = Math.max(0, Number(body.lowStockThreshold) || 0);
    if (body.trackInventory !== undefined) product.trackInventory = Boolean(body.trackInventory);
    if (body.minOrderQuantity !== undefined) product.minOrderQuantity = Math.max(1, parseInt(body.minOrderQuantity, 10) || 1);
    if (body.maxOrderQuantity !== undefined) product.maxOrderQuantity = Math.max(0, parseInt(body.maxOrderQuantity, 10) || 0);

    if (body.hasVariants !== undefined) product.hasVariants = Boolean(body.hasVariants);
    if (Array.isArray(body.variants)) product.variants = body.variants;
    if (Array.isArray(body.specifications)) {
      product.specifications = body.specifications.filter((s) => s && s.key && s.value);
    }

    if (body.weight !== undefined) product.weight = Math.max(0, Number(body.weight) || 500);
    if (body.weightUnit !== undefined) product.weightUnit = body.weightUnit === 'kg' ? 'kg' : 'g';
    if (body.length !== undefined) product.length = Math.max(0, Number(body.length) || 15);
    if (body.width !== undefined) product.width = Math.max(0, Number(body.width) || 12);
    if (body.height !== undefined) product.height = Math.max(0, Number(body.height) || 8);
    if (body.isFreeShipping !== undefined) product.isFreeShipping = Boolean(body.isFreeShipping);
    if (body.sellerShippingContribution !== undefined || body.shippingCharge !== undefined) {
      const contrib = Math.max(0, Number(body.sellerShippingContribution ?? body.shippingCharge) || 0);
      product.sellerShippingContribution = contrib;
      product.shippingCharge = contrib;
    }

    if (body.isReturnable !== undefined) product.isReturnable = Boolean(body.isReturnable);
    if (body.returnWindowDays !== undefined) product.returnWindowDays = Math.max(0, parseInt(body.returnWindowDays, 10) || 0);
    if (body.isReplaceable !== undefined) product.isReplaceable = Boolean(body.isReplaceable);
    if (body.manufacturingDate !== undefined) {
      product.manufacturingDate = body.manufacturingDate ? new Date(body.manufacturingDate) : null;
    }
    if (body.expiryDate !== undefined) {
      product.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
    }
    if (body.isFragile !== undefined) product.isFragile = Boolean(body.isFragile);
    if (body.requiresPrescription !== undefined) product.requiresPrescription = Boolean(body.requiresPrescription);
    if (body.isActive !== undefined) product.isActive = Boolean(body.isActive);

    if (APPROVER_ROLES.includes(role)) {
      if (body.isFeatured !== undefined) product.isFeatured = Boolean(body.isFeatured);
      if (body.isApproved !== undefined && Boolean(body.isApproved) !== product.isApproved) {
        product.isApproved = Boolean(body.isApproved);
        product.approvedBy = product.isApproved ? req.user._id : null;
        product.approvedAt = product.isApproved ? new Date() : null;
      }
      if (body.approvalNote !== undefined) product.approvalNote = String(body.approvalNote || '').trim();
    }

    await product.save();

    return res.status(200).json({
      status: 'success',
      message: 'Product updated successfully.',
      data: product,
    });
  } catch (error) {
    console.error('updateProduct Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to update product.',
    });
  }
};

/**
 * PATCH /api/products/:id/approval
 * Approve or Unapprove a product. Strictly restricted to APPROVER_ROLES + jurisdiction check.
 */
exports.toggleProductApproval = async (req, res) => {
  try {
    const role = getEffectiveRole(req);
    if (!APPROVER_ROLES.includes(role)) {
      return res.status(403).json({
        status: 'error',
        message: 'Only Super Admin, Admin, SPM, DPM, or Customer Support Manager can approve or unapprove products.',
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const allowed = await canAccessProduct(req, product);
    if (!allowed) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only approve or unapprove products belonging to sellers in your jurisdiction.',
      });
    }

    const nextApproved = req.body?.isApproved !== undefined ? Boolean(req.body.isApproved) : !product.isApproved;
    product.isApproved = nextApproved;
    product.approvedBy = nextApproved ? req.user._id : null;
    product.approvedAt = nextApproved ? new Date() : null;
    if (req.body?.approvalNote !== undefined) {
      product.approvalNote = String(req.body.approvalNote || '').trim();
    }

    await product.save();

    return res.status(200).json({
      status: 'success',
      message: nextApproved ? 'Product approved successfully.' : 'Product unapproved successfully.',
      data: product,
    });
  } catch (error) {
    console.error('toggleProductApproval Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update product approval status.',
    });
  }
};

/**
 * PATCH /api/products/:id/status
 * Activate or Deactivate a product listing (allowed for any role with access to the product).
 */
exports.toggleProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const allowed = await canAccessProduct(req, product);
    if (!allowed) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to change the status of this product.',
      });
    }

    const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !product.isActive;
    product.isActive = nextActive;
    await product.save();

    return res.status(200).json({
      status: 'success',
      message: nextActive ? 'Product activated successfully.' : 'Product deactivated successfully.',
      data: product,
    });
  } catch (error) {
    console.error('toggleProductStatus Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update product status.',
    });
  }
};

/**
 * DELETE /api/products/:id
 */
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }

    const allowed = await canAccessProduct(req, product);
    if (!allowed) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to delete this product.' });
    }

    await Product.findByIdAndDelete(id);

    return res.status(200).json({
      status: 'success',
      message: 'Product deleted successfully.',
    });
  } catch (error) {
    console.error('deleteProduct Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete product.',
    });
  }
};

exports.PRODUCT_MANAGER_ROLES = PRODUCT_MANAGER_ROLES;
exports.APPROVER_ROLES = APPROVER_ROLES;
