const mongoose = require('mongoose');
const Homepage = require('../models/Homepage');
const State = require('../models/State');
const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { sendNotification } = require('../utils/notificationService');

const GLOBAL_MANAGER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
const REGIONAL_MANAGER_ROLES = ['spm', 'dpm'];
const ALL_ALLOWED_ROLES = [...GLOBAL_MANAGER_ROLES, ...REGIONAL_MANAGER_ROLES];

const VALID_WIDGET_TYPES = ['text', 'banner', 'slider', 'horizontal_list', 'vertical_list', 'hyperlink', 'sellers'];

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

// In-memory cache for Indian pincode -> { district, state } resolution
const pincodeGeoCache = new Map();

async function resolveIndiaPincode(pincode) {
  const clean = String(pincode || '').trim();
  if (!/^\d{6}$/.test(clean)) return null;
  if (pincodeGeoCache.has(clean)) return pincodeGeoCache.get(clean);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
        clean
      )}&country=India&format=json&addressdetails=1`,
      {
        headers: { 'User-Agent': 'BazardootApp/1.0' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const addr = json?.[0]?.address;
      if (addr) {
        const resolved = {
          district: String(addr.state_district || addr.county || '')
            .trim()
            .replace(/\s+district$/i, '')
            .trim(),
          state: String(addr.state || '').trim(),
        };
        pincodeGeoCache.set(clean, resolved);
        return resolved;
      }
    }
  } catch {
    // Ignore external geocoder errors
  }
  return null;
}

/**
 * Resolve the effective active role for the request, enforcing X-Active-Role parity.
 */
function getEffectiveActiveRole(req) {
  const userRoles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  const headerRole = String(req.headers['x-active-role'] || '').trim().toLowerCase();

  if (headerRole && userRoles.includes(headerRole)) {
    return headerRole;
  }

  for (const r of ALL_ALLOWED_ROLES) {
    if (userRoles.includes(r)) return r;
  }

  return userRoles[0] || 'customer';
}

function isGlobalManager(role) {
  return GLOBAL_MANAGER_ROLES.includes(role);
}

/**
 * Extract assigned states for SPM and assigned { state, district } pairs for DPM.
 */
function getUserJurisdictions(user) {
  const spmStatesMap = new Map();
  const addSpmState = (s) => {
    const trimmed = String(s || '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!spmStatesMap.has(key)) spmStatesMap.set(key, trimmed);
  };

  if (Array.isArray(user?.assignedStates)) {
    user.assignedStates.forEach(addSpmState);
  }
  if (Array.isArray(user?.assignedRoles)) {
    user.assignedRoles.forEach((ar) => {
      if (ar?.role === 'spm' && ar?.isActive !== false && ar?.jurisdiction?.state) {
        addSpmState(ar.jurisdiction.state);
      }
    });
  }

  const dpmDistrictsMap = new Map();
  const addDpmDistrict = (state, district) => {
    const s = String(state || '').trim();
    const d = String(district || '').trim();
    if (!s || !d) return;
    const key = `${s.toLowerCase()}::${d.toLowerCase()}`;
    if (!dpmDistrictsMap.has(key)) dpmDistrictsMap.set(key, { state: s, district: d });
  };

  if (Array.isArray(user?.assignedDistricts)) {
    user.assignedDistricts.forEach((item) => addDpmDistrict(item?.state, item?.district));
  }
  if (Array.isArray(user?.assignedRoles)) {
    user.assignedRoles.forEach((ar) => {
      if (ar?.role === 'dpm' && ar?.isActive !== false && ar?.jurisdiction?.state && ar?.jurisdiction?.district) {
        addDpmDistrict(ar.jurisdiction.state, ar.jurisdiction.district);
      }
    });
  }

  return {
    spmStates: Array.from(spmStatesMap.values()),
    dpmDistricts: Array.from(dpmDistrictsMap.values()),
  };
}

/**
 * Sanitize and normalize widget definitions before saving.
 */
function sanitizeWidgets(rawWidgets) {
  if (!Array.isArray(rawWidgets)) return [];

  return rawWidgets
    .filter((w) => w && VALID_WIDGET_TYPES.includes(w.type))
    .map((w, idx) => {
      const id = String(w.id || `w_${Date.now()}_${idx}`).trim();
      const cfg = w.config && typeof w.config === 'object' ? w.config : {};

      if (w.type === 'text') {
        return {
          id,
          type: 'text',
          config: {
            text: String(cfg.text || ''),
            fontSize: String(cfg.fontSize || '18px').trim(),
            fontColor: String(cfg.fontColor || '').trim(),
            cssClass: String(cfg.cssClass || '').trim(),
            cssStyle: String(cfg.cssStyle || '').trim(),
          },
        };
      }

      if (w.type === 'banner') {
        const mediaId = String(cfg.mediaId || '').trim();
        return {
          id,
          type: 'banner',
          config: {
            mediaId,
            imageUrl: String(cfg.imageUrl || (mediaId ? `/api/media/${mediaId}/file` : '')).trim(),
            altText: String(cfg.altText || '').trim(),
            linkUrl: String(cfg.linkUrl || '').trim(),
          },
        };
      }

      if (w.type === 'slider') {
        const slides = Array.isArray(cfg.slides)
          ? cfg.slides
              .filter((s) => s && (s.mediaId || s.imageUrl))
              .map((s, sIdx) => {
                const mediaId = String(s.mediaId || '').trim();
                return {
                  id: String(s.id || `slide_${idx}_${sIdx}`),
                  mediaId,
                  imageUrl: String(s.imageUrl || (mediaId ? `/api/media/${mediaId}/file` : '')).trim(),
                  caption: String(s.caption || '').trim(),
                  linkUrl: String(s.linkUrl || '').trim(),
                };
              })
          : [];
        return {
          id,
          type: 'slider',
          config: { slides },
        };
      }

      if (w.type === 'horizontal_list' || w.type === 'vertical_list') {
        const entityType = cfg.entityType === 'category' ? 'category' : 'product';
        const rawIds = Array.isArray(cfg.itemIds) ? cfg.itemIds : [];
        const itemIds = rawIds.map((item) => String(item || '').trim()).filter(Boolean);
        const parsedLimit = Number(cfg.limit);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(Math.floor(parsedLimit), 50) : 10;
        return {
          id,
          type: w.type,
          config: {
            title: String(cfg.title || '').trim(),
            entityType,
            itemIds,
            limit,
          },
        };
      }

      if (w.type === 'sellers') {
        const rawIds = Array.isArray(cfg.itemIds) ? cfg.itemIds : [];
        const itemIds = rawIds.map((item) => String(item || '').trim()).filter(Boolean);
        const parsedLimit = Number(cfg.limit);
        const limit = Number.isFinite(Number(parsedLimit)) && parsedLimit > 0 ? Math.min(Math.floor(parsedLimit), 50) : 10;
        return {
          id,
          type: 'sellers',
          config: {
            title: String(cfg.title || '').trim(),
            itemIds,
            limit,
          },
        };
      }

      // hyperlink
      return {
        id,
        type: 'hyperlink',
        config: {
          text: String(cfg.text || '').trim(),
          url: String(cfg.url || '').trim(),
          openInNewTab: Boolean(cfg.openInNewTab),
          cssClass: String(cfg.cssClass || '').trim(),
          cssStyle: String(cfg.cssStyle || '').trim(),
        },
      };
    });
}

/**
 * Hydrate product and category details for horizontal_list and vertical_list widgets.
 */
async function hydrateWidgets(widgets = [], { includeUnapprovedProducts = false } = {}) {
  if (!Array.isArray(widgets) || widgets.length === 0) return [];

  const productIds = new Set();
  const categoryIds = new Set();
  const sellerIds = new Set();

  widgets.forEach((w) => {
    if ((w.type === 'horizontal_list' || w.type === 'vertical_list') && Array.isArray(w.config?.itemIds)) {
      const targetSet = w.config.entityType === 'category' ? categoryIds : productIds;
      w.config.itemIds.forEach((id) => {
        if (mongoose.Types.ObjectId.isValid(id)) targetSet.add(id);
      });
    } else if (w.type === 'sellers' && Array.isArray(w.config?.itemIds)) {
      w.config.itemIds.forEach((id) => {
        if (mongoose.Types.ObjectId.isValid(id)) sellerIds.add(id);
      });
    }
  });

  const [products, categories, sellers] = await Promise.all([
    productIds.size > 0
      ? Product.find({
          _id: { $in: Array.from(productIds) },
          isActive: true,
          ...(includeUnapprovedProducts ? {} : { isApproved: true }),
        })
          .select('name slug coverImage mrp sellingPrice hasVariants variants isQuickProduct sellerId sellerName offerId stockQuantity trackInventory gstRate isGstInclusive isFreeShipping sellerShippingContribution shippingCharge weight weightUnit')
          .populate('offerId', 'name discountType discountValue startDate endDate isActive')
          .lean()
      : [],
    categoryIds.size > 0
      ? Category.find({
          _id: { $in: Array.from(categoryIds) },
          isActive: true,
        })
          .select('name description coverImage icon')
          .lean()
      : [],
    sellerIds.size > 0
      ? User.find({
          _id: { $in: Array.from(sellerIds) },
          roles: 'seller',
          isActive: true,
        })
          .select('name sellerStoreAddress.businessName sellerStoreAddress.city sellerStoreAddress.district sellerStoreAddress.state')
          .lean()
      : [],
  ]);

  const productMap = new Map(products.map((p) => [p._id.toString(), applyOfferToProduct(p)]));
  const categoryMap = new Map(categories.map((c) => [c._id.toString(), c]));
  const sellerMap = new Map(
    sellers.map((s) => [
      s._id.toString(),
      {
        _id: s._id,
        name: s.name,
        businessName: s.sellerStoreAddress?.businessName || s.name,
        city: s.sellerStoreAddress?.city || '',
        district: s.sellerStoreAddress?.district || '',
        state: s.sellerStoreAddress?.state || '',
      },
    ])
  );

  return widgets.map((w) => {
    if (w.type === 'sellers') {
      const cfg = w.config || {};
      const limit = Number(cfg.limit) > 0 ? Number(cfg.limit) : 10;
      const resolvedItems = (Array.isArray(cfg.itemIds) ? cfg.itemIds : [])
        .map((id) => sellerMap.get(String(id)))
        .filter(Boolean)
        .slice(0, limit);
      return {
        ...w,
        resolvedItems,
      };
    }

    if (w.type !== 'horizontal_list' && w.type !== 'vertical_list') {
      return w;
    }

    const cfg = w.config || {};
    const limit = Number(cfg.limit) > 0 ? Number(cfg.limit) : 10;
    const itemMap = cfg.entityType === 'category' ? categoryMap : productMap;
    const resolvedItems = (Array.isArray(cfg.itemIds) ? cfg.itemIds : [])
      .map((id) => itemMap.get(String(id)))
      .filter(Boolean)
      .slice(0, limit);

    return {
      ...w,
      resolvedItems,
    };
  });
}

/**
 * Notify all active Super Admin, Admin, and Customer Support Manager users.
 */
async function notifyApprovers({ actorId, homepage, isUpdate = false }) {
  try {
    const approvers = await User.find({
      roles: { $in: GLOBAL_MANAGER_ROLES },
      isActive: true,
    })
      .select('_id')
      .lean();

    const recipientIds = approvers.map((u) => u._id);
    if (recipientIds.length === 0) return;

    const scopeLabel =
      homepage.scope === 'district'
        ? `${homepage.district}, ${homepage.state}`
        : homepage.scope === 'state'
        ? homepage.state
        : 'Global';

    await sendNotification({
      recipients: recipientIds,
      actorId,
      type: 'homepage_approval_request',
      title: isUpdate ? 'Homepage Update Pending Approval' : 'New Homepage Pending Approval',
      message: `Homepage "${homepage.title}" (${homepage.scope.toUpperCase()}: ${scopeLabel}) requires your review.`,
      entityType: 'Homepage',
      entityId: homepage._id,
      actionUrl: '#dashboard/homepage_requests',
      excludeActor: true,
      metadata: {
        homepageId: homepage._id.toString(),
        scope: homepage.scope,
        state: homepage.state,
        district: homepage.district,
      },
    });
  } catch (err) {
    console.error('notifyApprovers Error:', err);
  }
}

/**
 * @desc    Resolve and serve the active storefront homepage (District > State > Global), or preview a draft
 * @route   GET /api/homepages/storefront
 * @access  Public (previewId requires authenticated management role)
 */
const getStorefrontHomepage = async (req, res) => {
  try {
    const { state = '', district = '', previewId = '' } = req.query;

    // Preview Mode
    if (previewId) {
      if (!mongoose.Types.ObjectId.isValid(previewId)) {
        return res.status(400).json({ success: false, message: 'Invalid preview homepage ID.' });
      }
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required to preview homepage.' });
      }

      const activeRole = getEffectiveActiveRole(req);
      if (!ALL_ALLOWED_ROLES.includes(activeRole)) {
        return res.status(403).json({ success: false, message: 'You are not authorized to preview homepages.' });
      }

      const homepage = await Homepage.findById(previewId).lean();
      if (!homepage) {
        return res.status(404).json({ success: false, message: 'Homepage not found.' });
      }

      if (!isGlobalManager(activeRole) && homepage.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'You can only preview your own homepages.' });
      }

      const hydratedWidgets = await hydrateWidgets(homepage.draftWidgets || [], {
        includeUnapprovedProducts: true,
      });

      return res.json({
        success: true,
        isPreview: true,
        data: {
          _id: homepage._id,
          title: homepage.title,
          scope: homepage.scope,
          state: homepage.state,
          district: homepage.district,
          status: homepage.status,
          isActive: homepage.isActive,
          dynamicBackground: homepage.dynamicBackground || '',
          widgets: hydratedWidgets,
        },
      });
    }

    // Normal Storefront Resolution: District > State > Global
    const normalizePlace = (val = '') =>
      String(val || '')
        .trim()
        .replace(/\s+district$/i, '')
        .trim();

    const { city = '', pincode = '' } = req.query;
    const districtCandidates = Array.from(
      new Set([normalizePlace(district), normalizePlace(city)].filter(Boolean))
    );
    let cleanState = String(state || '').trim();
    let matched = null;

    // If pincode is provided and district/state are missing (or didn't match below), resolve via pincode
    const tryDistrictMatch = async (candidates, stateName) => {
      for (const candidate of candidates) {
        if (stateName) {
          const hit = await Homepage.findOne({
            scope: 'district',
            district: new RegExp(`^${escapeRegex(candidate)}$`, 'i'),
            state: new RegExp(`^${escapeRegex(stateName)}$`, 'i'),
            isActive: true,
            publishedAt: { $ne: null },
          })
            .sort({ publishedAt: -1, updatedAt: -1 })
            .lean();
          if (hit) return hit;
        }
        const hitNoState = await Homepage.findOne({
          scope: 'district',
          district: new RegExp(`^${escapeRegex(candidate)}$`, 'i'),
          isActive: true,
          publishedAt: { $ne: null },
        })
          .sort({ publishedAt: -1, updatedAt: -1 })
          .lean();
        if (hitNoState) return hitNoState;
      }
      return null;
    };

    matched = await tryDistrictMatch(districtCandidates, cleanState);

    if (!matched && pincode) {
      const geo = await resolveIndiaPincode(pincode);
      if (geo) {
        if (!cleanState && geo.state) cleanState = geo.state;
        if (geo.district) {
          matched = await tryDistrictMatch([geo.district], cleanState);
        }
      }
    }

    // If state is missing but we have a district/city name, infer state from States collection
    if (!matched && !cleanState && districtCandidates.length > 0) {
      const stateDoc = await State.findOne({
        districts: new RegExp(`^${escapeRegex(districtCandidates[0])}$`, 'i'),
        isActive: true,
      })
        .select('name')
        .lean();
      if (stateDoc?.name) {
        cleanState = stateDoc.name;
      }
    }

    if (!matched && cleanState) {
      matched = await Homepage.findOne({
        scope: 'state',
        state: new RegExp(`^${escapeRegex(cleanState)}$`, 'i'),
        isActive: true,
        publishedAt: { $ne: null },
      })
        .sort({ publishedAt: -1, updatedAt: -1 })
        .lean();
    }

    if (!matched) {
      matched = await Homepage.findOne({
        scope: 'global',
        isActive: true,
        publishedAt: { $ne: null },
      })
        .sort({ publishedAt: -1, updatedAt: -1 })
        .lean();
    }

    if (!matched) {
      return res.json({
        success: true,
        isPreview: false,
        data: null,
      });
    }

    const hydratedWidgets = await hydrateWidgets(matched.publishedWidgets || [], {
      includeUnapprovedProducts: false,
    });

    return res.json({
      success: true,
      isPreview: false,
      data: {
        _id: matched._id,
        title: matched.title,
        scope: matched.scope,
        state: matched.state,
        district: matched.district,
        dynamicBackground: matched.dynamicBackground || '',
        widgets: hydratedWidgets,
      },
    });
  } catch (err) {
    console.error('getStorefrontHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load storefront homepage.' });
  }
};

/**
 * @desc    Get allowed scopes & jurisdictions for the current user's active role
 * @route   GET /api/homepages/my-jurisdictions
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const getMyJurisdictions = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);

    if (isGlobalManager(activeRole)) {
      const states = await State.find({ isActive: true }).select('name code districts').sort({ name: 1 }).lean();
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: true,
          allowedScopes: ['global', 'state', 'district'],
          states,
        },
      });
    }

    const { spmStates, dpmDistricts } = getUserJurisdictions(req.user);

    if (activeRole === 'spm') {
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: false,
          allowedScopes: ['state'],
          assignedStates: spmStates,
          assignedDistricts: [],
        },
      });
    }

    if (activeRole === 'dpm') {
      return res.json({
        success: true,
        data: {
          activeRole,
          canCreateGlobal: false,
          allowedScopes: ['district'],
          assignedStates: [],
          assignedDistricts: dpmDistricts,
        },
      });
    }

    return res.status(403).json({ success: false, message: 'Role not authorized for homepage management.' });
  } catch (err) {
    console.error('getMyJurisdictions Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load jurisdictions.' });
  }
};

/**
 * @desc    List homepages (Admin/SuperAdmin/CSM see all; SPM/DPM see only their own)
 * @route   GET /api/homepages
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const getHomepages = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const scope = String(req.query.scope || '').trim();
    const status = String(req.query.status || '').trim();

    const filter = {};
    if (!isGlobalManager(activeRole)) {
      filter.createdBy = req.user._id;
    }

    if (scope && ['global', 'state', 'district'].includes(scope)) {
      filter.scope = scope;
    }
    if (status && ['pending', 'approved', 'denied'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { state: rx }, { district: rx }];
    }

    const [items, total] = await Promise.all([
      Homepage.find(filter)
        .populate('createdBy', 'name email mobile roles')
        .populate('reviewedBy', 'name email')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Homepage.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('getHomepages Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load homepages.' });
  }
};

/**
 * @desc    List homepage approval requests (Admin/SuperAdmin/CSM only)
 * @route   GET /api/homepages/requests
 * @access  Protected (super_admin, admin, customer_support_manager)
 */
const getHomepageRequests = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = String(req.query.search || '').trim();
    const scope = String(req.query.scope || '').trim();
    const status = String(req.query.status || 'pending').trim();

    const filter = {
      creatorRole: { $in: ['spm', 'dpm'] },
    };

    if (status && status !== 'all' && ['pending', 'approved', 'denied'].includes(status)) {
      filter.status = status;
    }
    if (scope && ['state', 'district'].includes(scope)) {
      filter.scope = scope;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { state: rx }, { district: rx }];
    }

    const [items, total, pendingCount, approvedCount, deniedCount] = await Promise.all([
      Homepage.find(filter)
        .populate('createdBy', 'name email mobile roles')
        .populate('reviewedBy', 'name email')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Homepage.countDocuments(filter),
      Homepage.countDocuments({ creatorRole: { $in: ['spm', 'dpm'] }, status: 'pending' }),
      Homepage.countDocuments({ creatorRole: { $in: ['spm', 'dpm'] }, status: 'approved' }),
      Homepage.countDocuments({ creatorRole: { $in: ['spm', 'dpm'] }, status: 'denied' }),
    ]);

    return res.json({
      success: true,
      data: items,
      summary: {
        pending: pendingCount,
        approved: approvedCount,
        denied: deniedCount,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('getHomepageRequests Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load homepage requests.' });
  }
};

/**
 * @desc    Get single homepage details (with hydrated draft widgets for editor/viewer)
 * @route   GET /api/homepages/:id
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const getHomepageById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id)
      .populate('createdBy', 'name email mobile roles')
      .populate('reviewedBy', 'name email')
      .lean();

    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && homepage.createdBy?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this homepage.' });
    }

    const hydratedDraftWidgets = await hydrateWidgets(homepage.draftWidgets || [], {
      includeUnapprovedProducts: true,
    });

    return res.json({
      success: true,
      data: {
        ...homepage,
        draftWidgets: hydratedDraftWidgets,
      },
    });
  } catch (err) {
    console.error('getHomepageById Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load homepage details.' });
  }
};

/**
 * Validate scope/state/district against the user's active role and assigned jurisdictions.
 */
function validateScopeForRole({ activeRole, user, scope, state, district }) {
  if (!['global', 'state', 'district'].includes(scope)) {
    return 'Invalid homepage scope.';
  }

  if (scope === 'state' && !state) {
    return 'State is required for a state homepage.';
  }
  if (scope === 'district' && (!state || !district)) {
    return 'Both state and district are required for a district homepage.';
  }

  if (isGlobalManager(activeRole)) {
    return null;
  }

  const { spmStates, dpmDistricts } = getUserJurisdictions(user);

  if (activeRole === 'spm') {
    if (scope !== 'state') {
      return 'SPM can only create or manage state homepages.';
    }
    const allowed = spmStates.some((s) => s.toLowerCase() === state.toLowerCase());
    if (!allowed) {
      return `You are not assigned to manage state "${state}".`;
    }
    return null;
  }

  if (activeRole === 'dpm') {
    if (scope !== 'district') {
      return 'DPM can only create or manage district homepages.';
    }
    const allowed = dpmDistricts.some(
      (d) => d.state.toLowerCase() === state.toLowerCase() && d.district.toLowerCase() === district.toLowerCase()
    );
    if (!allowed) {
      return `You are not assigned to manage district "${district}, ${state}".`;
    }
    return null;
  }

  return 'Your active role is not authorized to manage homepages.';
}

/**
 * @desc    Create a new homepage
 * @route   POST /api/homepages
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const createHomepage = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);
    const title = String(req.body.title || '').trim();
    const scope = String(req.body.scope || '').trim();
    const state = scope === 'global' ? '' : String(req.body.state || '').trim();
    const district = scope === 'district' ? String(req.body.district || '').trim() : '';
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;
    const widgets = sanitizeWidgets(req.body.draftWidgets || req.body.widgets || []);
    const dynamicBackground = String(req.body.dynamicBackground || '').trim().slice(0, 80);

    if (!title) {
      return res.status(400).json({ success: false, message: 'Homepage title is required.' });
    }

    const scopeError = validateScopeForRole({ activeRole, user: req.user, scope, state, district });
    if (scopeError) {
      return res.status(403).json({ success: false, message: scopeError });
    }

    const autoApprove = isGlobalManager(activeRole);
    const now = new Date();

    const homepage = await Homepage.create({
      title,
      scope,
      state,
      district,
      isActive,
      status: autoApprove ? 'approved' : 'pending',
      reviewNote: '',
      reviewedBy: autoApprove ? req.user._id : null,
      reviewedAt: autoApprove ? now : null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
      creatorRole: activeRole,
      draftWidgets: widgets,
      publishedWidgets: autoApprove ? widgets : [],
      publishedAt: autoApprove ? now : null,
      dynamicBackground,
    });

    if (!autoApprove) {
      await notifyApprovers({ actorId: req.user._id, homepage, isUpdate: false });
    }

    return res.status(201).json({
      success: true,
      message: autoApprove
        ? 'Homepage created and published.'
        : 'Homepage created and submitted for approval.',
      data: homepage,
    });
  } catch (err) {
    console.error('createHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create homepage.' });
  }
};

/**
 * @desc    Update an existing homepage (SPM/DPM edits require re-approval while keeping previous published version live)
 * @route   PUT /api/homepages/:id
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const updateHomepage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id);
    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && homepage.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only edit your own homepages.' });
    }

    const title = req.body.title !== undefined ? String(req.body.title).trim() : homepage.title;
    const scope = req.body.scope !== undefined ? String(req.body.scope).trim() : homepage.scope;
    const state = scope === 'global' ? '' : String(req.body.state ?? homepage.state).trim();
    const district = scope === 'district' ? String(req.body.district ?? homepage.district).trim() : '';
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : homepage.isActive;
    const widgets =
      req.body.draftWidgets !== undefined || req.body.widgets !== undefined
        ? sanitizeWidgets(req.body.draftWidgets || req.body.widgets || [])
        : homepage.draftWidgets;
    const dynamicBackground =
      req.body.dynamicBackground !== undefined
        ? String(req.body.dynamicBackground || '').trim().slice(0, 80)
        : homepage.dynamicBackground || '';

    if (!title) {
      return res.status(400).json({ success: false, message: 'Homepage title is required.' });
    }

    const scopeError = validateScopeForRole({ activeRole, user: req.user, scope, state, district });
    if (scopeError) {
      return res.status(403).json({ success: false, message: scopeError });
    }

    const autoApprove = isGlobalManager(activeRole);
    const now = new Date();

    homepage.title = title;
    homepage.scope = scope;
    homepage.state = state;
    homepage.district = district;
    homepage.isActive = isActive;
    homepage.draftWidgets = widgets;
    homepage.dynamicBackground = dynamicBackground;
    homepage.updatedBy = req.user._id;

    if (autoApprove) {
      homepage.status = 'approved';
      homepage.publishedWidgets = widgets;
      homepage.publishedAt = now;
      homepage.reviewedBy = req.user._id;
      homepage.reviewedAt = now;
    } else {
      // Keep publishedWidgets & publishedAt untouched so live approved version stays active until re-approved
      homepage.status = 'pending';
      homepage.reviewNote = '';
      homepage.reviewedBy = null;
      homepage.reviewedAt = null;
    }

    await homepage.save();

    if (!autoApprove) {
      await notifyApprovers({ actorId: req.user._id, homepage, isUpdate: true });
    }

    return res.json({
      success: true,
      message: autoApprove
        ? 'Homepage updated and published.'
        : 'Homepage changes saved and submitted for approval.',
      data: homepage,
    });
  } catch (err) {
    console.error('updateHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update homepage.' });
  }
};

/**
 * @desc    Approve a pending homepage request and publish its draft widgets
 * @route   PATCH /api/homepages/:id/approve
 * @access  Protected (super_admin, admin, customer_support_manager)
 */
const approveHomepage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id);
    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    const now = new Date();
    homepage.status = 'approved';
    homepage.publishedWidgets = homepage.draftWidgets || [];
    homepage.publishedAt = now;
    homepage.isActive = true;
    homepage.reviewedBy = req.user._id;
    homepage.reviewedAt = now;
    homepage.reviewNote = String(req.body?.note || '').trim();

    await homepage.save();

    await sendNotification({
      recipients: [homepage.createdBy],
      actorId: req.user._id,
      type: 'homepage_approved',
      title: 'Homepage Approved',
      message: `Your homepage "${homepage.title}" has been approved and is now live.${
        homepage.reviewNote ? ` Note: ${homepage.reviewNote}` : ''
      }`,
      entityType: 'Homepage',
      entityId: homepage._id,
      actionUrl: '#dashboard/homepages',
      excludeActor: true,
    });

    return res.json({
      success: true,
      message: 'Homepage approved and activated.',
      data: homepage,
    });
  } catch (err) {
    console.error('approveHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to approve homepage.' });
  }
};

/**
 * @desc    Deny a homepage request and notify its creator
 * @route   PATCH /api/homepages/:id/deny
 * @access  Protected (super_admin, admin, customer_support_manager)
 */
const denyHomepage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id);
    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    homepage.status = 'denied';
    homepage.reviewedBy = req.user._id;
    homepage.reviewedAt = new Date();
    homepage.reviewNote = String(req.body?.note || '').trim();

    await homepage.save();

    await sendNotification({
      recipients: [homepage.createdBy],
      actorId: req.user._id,
      type: 'homepage_denied',
      title: 'Homepage Request Denied',
      message: `Your homepage "${homepage.title}" was denied.${
        homepage.reviewNote ? ` Reason: ${homepage.reviewNote}` : ''
      }`,
      entityType: 'Homepage',
      entityId: homepage._id,
      actionUrl: '#dashboard/homepages',
      excludeActor: true,
    });

    return res.json({
      success: true,
      message: 'Homepage request denied.',
      data: homepage,
    });
  } catch (err) {
    console.error('denyHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to deny homepage.' });
  }
};

/**
 * @desc    Toggle isActive flag on a homepage
 * @route   PATCH /api/homepages/:id/toggle-active
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const toggleHomepageActive = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id);
    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && homepage.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only toggle your own homepages.' });
    }

    homepage.isActive = !homepage.isActive;
    homepage.updatedBy = req.user._id;
    await homepage.save();

    return res.json({
      success: true,
      message: `Homepage ${homepage.isActive ? 'activated' : 'deactivated'}.`,
      data: homepage,
    });
  } catch (err) {
    console.error('toggleHomepageActive Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to toggle homepage status.' });
  }
};

/**
 * @desc    Delete a homepage
 * @route   DELETE /api/homepages/:id
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const deleteHomepage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid homepage ID.' });
    }

    const homepage = await Homepage.findById(id);
    if (!homepage) {
      return res.status(404).json({ success: false, message: 'Homepage not found.' });
    }

    const activeRole = getEffectiveActiveRole(req);
    if (!isGlobalManager(activeRole) && homepage.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only delete your own homepages.' });
    }

    await homepage.deleteOne();

    return res.json({
      success: true,
      message: 'Homepage deleted successfully.',
    });
  } catch (err) {
    console.error('deleteHomepage Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete homepage.' });
  }
};

/**
 * @desc    Search independent sellers scoped by homepage target (global, state, or district)
 * @route   GET /api/homepages/sellers/search
 * @access  Protected (super_admin, admin, customer_support_manager, spm, dpm)
 */
const searchHomepageSellers = async (req, res) => {
  try {
    const activeRole = getEffectiveActiveRole(req);
    const search = String(req.query.search || '').trim();
    const scope = String(req.query.scope || 'global').trim();
    const state = String(req.query.state || '').trim();
    const district = String(req.query.district || '').trim();

    const conditions = [{ roles: 'seller', isActive: true }];

    // Enforce location scoping based on homepage scope (and SPM/DPM role)
    if (scope === 'state' || activeRole === 'spm') {
      if (!state) {
        return res.json({ success: true, data: [] });
      }
      const stateRx = new RegExp(`^${escapeRegex(state)}$`, 'i');
      conditions.push({
        $or: [
          { 'sellerStoreAddress.state': stateRx },
          { assignedRoles: { $elemMatch: { role: 'seller', isActive: { $ne: false }, 'jurisdiction.state': stateRx } } },
        ],
      });
    } else if (scope === 'district' || activeRole === 'dpm') {
      if (!district) {
        return res.json({ success: true, data: [] });
      }
      const districtRx = new RegExp(`^${escapeRegex(district)}$`, 'i');
      const districtOr = [
        { 'sellerStoreAddress.district': districtRx },
        { assignedRoles: { $elemMatch: { role: 'seller', isActive: { $ne: false }, 'jurisdiction.district': districtRx } } },
      ];
      conditions.push({ $or: districtOr });

      if (state) {
        const stateRx = new RegExp(`^${escapeRegex(state)}$`, 'i');
        conditions.push({
          $or: [
            { 'sellerStoreAddress.state': stateRx },
            { assignedRoles: { $elemMatch: { role: 'seller', isActive: { $ne: false }, 'jurisdiction.state': stateRx } } },
          ],
        });
      }
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { name: rx },
          { email: rx },
          { mobile: rx },
          { 'sellerStoreAddress.businessName': rx },
          { 'sellerStoreAddress.city': rx },
          { 'sellerStoreAddress.district': rx },
          { 'sellerStoreAddress.state': rx },
        ],
      });
    }

    const sellers = await User.find({ $and: conditions })
      .select('name email mobile sellerStoreAddress.businessName sellerStoreAddress.city sellerStoreAddress.district sellerStoreAddress.state')
      .sort({ name: 1 })
      .limit(25)
      .lean();

    const formatted = sellers.map((s) => ({
      _id: s._id,
      name: s.name,
      businessName: s.sellerStoreAddress?.businessName || s.name,
      city: s.sellerStoreAddress?.city || '',
      district: s.sellerStoreAddress?.district || '',
      state: s.sellerStoreAddress?.state || '',
    }));

    return res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('searchHomepageSellers Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to search sellers.' });
  }
};

module.exports = {
  getStorefrontHomepage,
  getMyJurisdictions,
  searchHomepageSellers,
  getHomepages,
  getHomepageRequests,
  getHomepageById,
  createHomepage,
  updateHomepage,
  approveHomepage,
  denyHomepage,
  toggleHomepageActive,
  deleteHomepage,
};
