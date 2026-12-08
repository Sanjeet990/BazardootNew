const User = require('../models/User');
const ShippingMode = require('../models/ShippingMode');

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
  if (!isPointInRing(lng, lat, geometry.coordinates[0])) return false;
  for (let i = 1; i < geometry.coordinates.length; i += 1) {
    if (isPointInRing(lng, lat, geometry.coordinates[i])) return false;
  }
  return true;
}

/**
 * Checks whether a seller's store is currently open in IST (Asia/Kolkata).
 * If storeTiming is not configured at all, treats store as open by default.
 */
function isSellerStoreOpen(storeTiming) {
  if (!storeTiming) return true;
  if (storeTiming.is24Hours) return true;
  const openStr = String(storeTiming.openTime || '').trim();
  const closeStr = String(storeTiming.closeTime || '').trim();
  if (!openStr || !closeStr) return true;

  const parseMinutes = (hhmm) => {
    const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  };
  const openMin = parseMinutes(openStr);
  const closeMin = parseMinutes(closeStr);
  if (openMin === null || closeMin === null) return true;

  // Current IST time
  const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const curMin = nowIst.getHours() * 60 + nowIst.getMinutes();

  if (closeMin >= openMin) {
    return curMin >= openMin && curMin <= closeMin;
  }
  // Overnight window (e.g., 20:00 to 04:00)
  return curMin >= openMin || curMin <= closeMin;
}

async function getActiveFranchises() {
  return User.find({
    roles: 'franchise',
    isActive: true,
    'franchiseServiceArea.geometry.coordinates.0.3': { $exists: true },
  })
    .select('name franchiseServiceArea')
    .lean();
}

function findFranchiseForPoint(lat, lng, franchises) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng) || (nLat === 0 && nLng === 0)) {
    return null;
  }
  for (const fr of franchises) {
    if (isPointInGeoJsonPolygon(nLng, nLat, fr.franchiseServiceArea?.geometry)) {
      return fr;
    }
  }
  return null;
}

/**
 * Checks if a product/seller is eligible to show Quick Products for the given user coordinates.
 */
function isQuickAvailableForUser(seller, userLat, userLng, activeFranchises) {
  if (!isSellerStoreOpen(seller?.sellerStoreAddress?.storeTiming)) {
    return false;
  }
  const sLat = seller?.sellerStoreAddress?.latitude;
  const sLng = seller?.sellerStoreAddress?.longitude;
  const sellerFranchise = findFranchiseForPoint(sLat, sLng, activeFranchises);
  if (!sellerFranchise) return false;

  const uLat = Number(userLat);
  const uLng = Number(userLng);
  if (!Number.isFinite(uLat) || !Number.isFinite(uLng) || (uLat === 0 && uLng === 0)) {
    return false;
  }
  return isPointInGeoJsonPolygon(uLng, uLat, sellerFranchise.franchiseServiceArea?.geometry);
}

/**
 * Computes shipping charge for a ShippingMode given aggregated package weight (kg),
 * dimensions (cm), and group subtotal (₹). Applied ONCE per seller checkout.
 */
function computeShippingModeCharge(mode, { totalWeightKg, maxLength, maxWidth, maxHeight, subtotal }) {
  if (mode.isFreeShipping) return 0;
  const rules = Array.isArray(mode.pricingRules) ? mode.pricingRules : [];
  if (rules.length === 0) return 0;

  // Match by weight + dimensions + price
  let matched = rules.find(
    (r) =>
      totalWeightKg >= r.minWeight &&
      totalWeightKg <= r.maxWeight &&
      subtotal >= r.minPrice &&
      (r.maxPrice === 0 || subtotal <= r.maxPrice) &&
      maxLength <= (r.length || 9999) &&
      maxWidth <= (r.width || 9999) &&
      maxHeight <= (r.height || 9999)
  );

  // Fallback match by price range only
  if (!matched) {
    matched = rules.find(
      (r) => subtotal >= r.minPrice && (r.maxPrice === 0 || subtotal <= r.maxPrice)
    );
  }

  // Final fallback: first rule
  if (!matched) matched = rules[0];

  const charge = mode.scope === 'All India' || mode.scope === 'Same State'
    ? Number(matched.courierShippingCharge || matched.shippingCharge || 0)
    : Number(matched.shippingCharge || matched.courierShippingCharge || 0);

  return Math.max(0, Math.round(charge * 100) / 100);
}

/**
 * Resolves available ShippingModes and calculates shipping breakdown for a seller checkout group.
 */
async function resolveShippingForCheckout({ seller, deliveryAddress, isQuickOrder, cartItems }) {
  const activeFranchises = await getActiveFranchises();
  const allModes = await ShippingMode.find({ isActive: true }).sort({ createdAt: 1 }).lean();

  const sLat = seller?.sellerStoreAddress?.latitude;
  const sLng = seller?.sellerStoreAddress?.longitude;
  const sellerFranchise = findFranchiseForPoint(sLat, sLng, activeFranchises);
  const storeOpen = isSellerStoreOpen(seller?.sellerStoreAddress?.storeTiming);

  const uLat = deliveryAddress?.latitude;
  const uLng = deliveryAddress?.longitude;
  const bothInSameFranchise =
    Boolean(sellerFranchise) &&
    Number.isFinite(Number(uLat)) &&
    Number.isFinite(Number(uLng)) &&
    isPointInGeoJsonPolygon(Number(uLng), Number(uLat), sellerFranchise.franchiseServiceArea?.geometry);

  const sellerState = String(seller?.sellerStoreAddress?.state || '').trim().toLowerCase();
  const sellerDistrict = String(seller?.sellerStoreAddress?.district || '').trim().toLowerCase();
  const userState = String(deliveryAddress?.state || '').trim().toLowerCase();
  const userDistrict = String(deliveryAddress?.district || '').trim().toLowerCase();

  const sameState = Boolean(sellerState && userState && sellerState === userState);
  const sameDistrict = Boolean(sameState && sellerDistrict && userDistrict && sellerDistrict === userDistrict);

  let eligibleModes = [];

  if (isQuickOrder) {
    // Quick products: ONLY instant shipping when both in same franchise geofence & store open
    if (bothInSameFranchise && storeOpen) {
      eligibleModes = allModes.filter((m) => m.isInstantShipping);
    }
  } else if (!sellerFranchise) {
    // Seller doesn't fall in any franchise's geofenced area -> ONLY All India shipping
    eligibleModes = allModes.filter((m) => !m.isInstantShipping && m.scope === 'All India');
  } else if (bothInSameFranchise) {
    // Both in franchise geofenced serviceable area & NOT quick product -> Pin & District scoped
    eligibleModes = allModes.filter(
      (m) => !m.isInstantShipping && (m.scope === 'Same Pin' || m.scope === 'Same District')
    );
  } else if (sameDistrict) {
    eligibleModes = allModes.filter(
      (m) =>
        !m.isInstantShipping &&
        (m.scope === 'Same District' || m.scope === 'Same State' || m.scope === 'All India')
    );
  } else if (sameState) {
    eligibleModes = allModes.filter(
      (m) => !m.isInstantShipping && (m.scope === 'Same State' || m.scope === 'All India')
    );
  } else {
    eligibleModes = allModes.filter((m) => !m.isInstantShipping && m.scope === 'All India');
  }

  // Fallback if no modes matched (except strict Quick Order when closed/outside geofence)
  if (eligibleModes.length === 0 && !isQuickOrder) {
    eligibleModes = allModes.filter((m) => !m.isInstantShipping && m.scope === 'All India');
  }

  // Aggregate package weight & dimensions across items in this seller group
  let totalWeightGrams = 0;
  let maxLength = 15;
  let maxWidth = 12;
  let maxHeight = 8;
  let subtotal = 0;
  let anyFreeShipping = false;
  let maxSellerContribution = 0;

  for (const item of cartItems) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const w = Number(item.weight) > 0 ? Number(item.weight) : 500;
    const wGrams = item.weightUnit === 'kg' ? w * 1000 : w;
    totalWeightGrams += wGrams * qty;
    maxLength = Math.max(maxLength, Number(item.length) || 15);
    maxWidth = Math.max(maxWidth, Number(item.width) || 12);
    maxHeight = Math.max(maxHeight, Number(item.height) || 8);
    subtotal += Number(item.lineTotal || 0);
    if (item.isFreeShipping) anyFreeShipping = true;
    const contrib = Number(item.sellerShippingContribution ?? item.shippingCharge ?? 0);
    if (contrib > maxSellerContribution) maxSellerContribution = contrib;
  }

  const totalWeightKg = Math.max(0.1, Math.round((totalWeightGrams / 1000) * 100) / 100);

  const modesWithCost = eligibleModes.map((mode) => {
    const totalShippingCharge = computeShippingModeCharge(mode, {
      totalWeightKg,
      maxLength,
      maxWidth,
      maxHeight,
      subtotal,
    });
    const sellerShippingContribution = anyFreeShipping
      ? totalShippingCharge
      : Math.min(totalShippingCharge, maxSellerContribution);
    const customerShippingPayable = Math.max(
      0,
      Math.round((totalShippingCharge - sellerShippingContribution) * 100) / 100
    );

    return {
      _id: mode._id,
      shippingName: mode.shippingName,
      shippingTime: mode.shippingTime,
      deliveryTime: mode.deliveryTime,
      scope: mode.scope,
      isInstantShipping: Boolean(mode.isInstantShipping),
      isFreeShipping: Boolean(mode.isFreeShipping || anyFreeShipping),
      totalShippingCharge,
      sellerShippingContribution,
      customerShippingPayable,
    };
  });

  return {
    modes: modesWithCost,
    bothInSameFranchise,
    storeOpen,
    hasSellerFranchise: Boolean(sellerFranchise),
  };
}

module.exports = {
  isPointInGeoJsonPolygon,
  isSellerStoreOpen,
  getActiveFranchises,
  findFranchiseForPoint,
  isQuickAvailableForUser,
  resolveShippingForCheckout,
};
