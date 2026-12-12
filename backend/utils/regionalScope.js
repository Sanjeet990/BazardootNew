/**
 * Regional (SPM / DPM) jurisdiction scoping — single source of truth.
 *
 * - SPM  (State Project Manager,    role `spm`): manages sellers, franchises
 *   and DPMs of their assigned state(s)   (`user.assignedStates`).
 * - DPM  (District Project Manager, role `dpm`): manages sellers and
 *   franchises of their assigned district(s)
 *   (`user.assignedDistricts: [{ state, district }]`).
 *
 * A target user's geography is, by role:
 *   seller    -> sellerStoreAddress.state / .district   (their store)
 *   franchise -> franchiseOfficeAddress.state / .district (their office/hub)
 *   dpm       -> assignedDistricts[]                    (their jurisdiction)
 *
 * Global managers (super_admin / admin / customer_support_manager) are NOT
 * regionally scoped and keep the pre-existing platform-wide behaviour.
 * Every helper here is purely additive: non-regional roles are unaffected.
 */

// customer_support_agent is a global manager only where route RBAC already
// admits it (user management); routes for products/orders/offers/payouts do
// not admit it, so it never reaches those scoped handlers.
const GLOBAL_MANAGER_ROLES = ['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'];
const REGIONAL_MANAGER_ROLES = ['spm', 'dpm'];

// Roles a regional manager may see/manage (and, for SPM, also DPMs).
const SPM_TARGET_ROLES = ['seller', 'franchise', 'dpm'];
const DPM_TARGET_ROLES = ['seller', 'franchise'];

function getEffectiveRole(req) {
  const roles = Array.isArray(req?.user?.roles) ? req.user.roles : [];
  const requested = String(req?.headers?.['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;
  return roles.includes('super_admin') ? 'super_admin' : roles[0] || '';
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function exactInsensitiveRegex(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

function norm(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Resolve the caller's regional scope from the authenticated user.
 * Shape: { role, userId, isGlobalManager, isRegionalManager, states,
 *          districts, allowedTargetRoles, hasJurisdiction }
 */
function getRegionalScope(req) {
  const role = getEffectiveRole(req);
  const user = req?.user || {};
  const isRegionalManager = REGIONAL_MANAGER_ROLES.includes(role);

  const states =
    role === 'spm'
      ? [...new Set((Array.isArray(user.assignedStates) ? user.assignedStates : []).map((s) => String(s).trim()).filter(Boolean))]
      : [];

  const districts =
    role === 'dpm'
      ? (Array.isArray(user.assignedDistricts) ? user.assignedDistricts : [])
          .filter((d) => d && String(d.state || '').trim() && String(d.district || '').trim())
          .map((d) => ({ state: String(d.state).trim(), district: String(d.district).trim() }))
      : [];

  return {
    role,
    userId: user._id || null,
    isGlobalManager: GLOBAL_MANAGER_ROLES.includes(role),
    isRegionalManager,
    states,
    districts,
    allowedTargetRoles: role === 'spm' ? SPM_TARGET_ROLES : role === 'dpm' ? DPM_TARGET_ROLES : [],
    hasJurisdiction: role === 'spm' ? states.length > 0 : role === 'dpm' ? districts.length > 0 : false,
  };
}

/** Does a (state, district) pair fall inside this regional scope? */
function locationInScope(scope, state, district) {
  if (!scope || !scope.isRegionalManager) return true;
  if (scope.role === 'spm') {
    const s = norm(state);
    return Boolean(s) && scope.states.some((st) => norm(st) === s);
  }
  if (scope.role === 'dpm') {
    const s = norm(state);
    const d = norm(district);
    if (!s || !d) return false;
    return scope.districts.some((dd) => norm(dd.state) === s && norm(dd.district) === d);
  }
  return false;
}

/** Geography of a target user document (plain object or mongoose doc). */
function getUserGeography(target) {
  const t = target && typeof target.toObject === 'function' ? target.toObject() : target || {};
  return {
    roles: Array.isArray(t.roles) ? t.roles : [],
    sellerState: String(t.sellerStoreAddress?.state || '').trim(),
    sellerDistrict: String(t.sellerStoreAddress?.district || '').trim(),
    franchiseState: String(t.franchiseOfficeAddress?.state || '').trim(),
    franchiseDistrict: String(t.franchiseOfficeAddress?.district || '').trim(),
    assignedDistricts: Array.isArray(t.assignedDistricts) ? t.assignedDistricts : [],
    assignedStates: Array.isArray(t.assignedStates) ? t.assignedStates : [],
  };
}

/** True when the target holds at least one role the manager may manage and
 *  that role's geography lies inside the manager's jurisdiction. */
function isUserInRegionalScope(scope, target) {
  if (!scope || !target) return false;
  if (!scope.isRegionalManager) return true;
  const geo = getUserGeography(target);
  if (geo.roles.includes('seller') && scope.allowedTargetRoles.includes('seller')) {
    if (locationInScope(scope, geo.sellerState, geo.sellerDistrict)) return true;
  }
  if (geo.roles.includes('franchise') && scope.allowedTargetRoles.includes('franchise')) {
    if (locationInScope(scope, geo.franchiseState, geo.franchiseDistrict)) return true;
  }
  if (geo.roles.includes('dpm') && scope.allowedTargetRoles.includes('dpm')) {
    // SPM -> DPM: any assigned district inside the SPM's states.
    if (scope.districts.length === 0 && geo.assignedDistricts.some((d) => locationInScope(scope, d.state, d.district))) {
      return true;
    }
    if (scope.role === 'spm' && geo.assignedDistricts.some((d) => locationInScope(scope, d.state, ''))) {
      return true;
    }
  }
  return false;
}

/** True when a manageable target has no geography assigned yet (e.g. a
 *  freshly created seller/franchise/DPM a regional manager is onboarding). */
function hasUnassignedGeography(scope, target) {
  if (!scope || !scope.isRegionalManager) return false;
  const geo = getUserGeography(target);
  if (geo.roles.includes('seller') && scope.allowedTargetRoles.includes('seller')) {
    if (!geo.sellerState && !geo.sellerDistrict) return true;
  }
  if (geo.roles.includes('franchise') && scope.allowedTargetRoles.includes('franchise')) {
    if (!geo.franchiseState && !geo.franchiseDistrict) return true;
  }
  if (geo.roles.includes('dpm') && scope.allowedTargetRoles.includes('dpm')) {
    if (geo.assignedDistricts.length === 0) return true;
  }
  return false;
}

/**
 * Access check for a single target user.
 * - Global managers: always allowed.
 * - Regional managers: only their own account, in-scope users, and
 *   (optionally) not-yet-geocoded onboarding targets of manageable roles.
 * - Any other effective role: denied (defence in depth behind route RBAC).
 */
function canRegionalManagerAccessUser(scope, target, { allowUnassigned = false } = {}) {
  if (!scope || !target) return false;
  if (scope.isGlobalManager) return true;
  if (!scope.isRegionalManager) return false;
  const targetId = String(target._id || '');
  if (targetId && scope.userId && targetId === String(scope.userId)) return true;
  if (isUserInRegionalScope(scope, target)) return true;
  if (allowUnassigned && hasUnassignedGeography(scope, target)) return true;
  return false;
}

/** Human-readable denial message for regional user guards. */
function regionalDenialMessage(scope) {
  return scope && scope.role === 'dpm'
    ? 'Access denied: DPMs can only manage sellers and franchises in their assigned district(s).'
    : 'Access denied: SPMs can only manage sellers, franchises and DPMs in their assigned state(s).';
}

/**
 * Mongo filter fragment restricting a users list to the manager's region.
 * Returns {} for global managers and { _id: null } when a regional
 * manager has no jurisdiction assigned yet.
 */
function buildRegionalUserFilter(scope) {
  if (!scope || scope.isGlobalManager) return {};
  if (!scope.isRegionalManager) return { _id: null };
  if (!scope.hasJurisdiction) return { _id: null };

  if (scope.role === 'spm') {
    const stateRegexes = scope.states.map(exactInsensitiveRegex);
    return {
      $or: [
        { roles: 'seller', 'sellerStoreAddress.state': { $in: stateRegexes } },
        { roles: 'franchise', 'franchiseOfficeAddress.state': { $in: stateRegexes } },
        {
          roles: 'dpm',
          assignedDistricts: { $elemMatch: { state: { $in: stateRegexes } } },
        },
      ],
    };
  }

  // DPM
  return {
    $or: [
      {
        roles: 'seller',
        $or: scope.districts.map((d) => ({
          'sellerStoreAddress.state': exactInsensitiveRegex(d.state),
          'sellerStoreAddress.district': exactInsensitiveRegex(d.district),
        })),
      },
      {
        roles: 'franchise',
        $or: scope.districts.map((d) => ({
          'franchiseOfficeAddress.state': exactInsensitiveRegex(d.state),
          'franchiseOfficeAddress.district': exactInsensitiveRegex(d.district),
        })),
      },
    ],
  };
}

/**
 * Mongo fragment matching `prefix.state` / `prefix.district` fields
 * (e.g. 'sellerStoreAddress', 'franchiseOfficeAddress') inside the scope.
 */
function buildLocationScopeFragment(scope, prefix) {
  if (!scope || scope.isGlobalManager) return {};
  if (!scope.isRegionalManager || !scope.hasJurisdiction) return { _id: null };
  if (scope.role === 'spm') {
    return { [`${prefix}.state`]: { $in: scope.states.map(exactInsensitiveRegex) } };
  }
  return {
    $or: scope.districts.map((d) => ({
      [`${prefix}.state`]: exactInsensitiveRegex(d.state),
      [`${prefix}.district`]: exactInsensitiveRegex(d.district),
    })),
  };
}

/**
 * Mongo fragment matching denormalised sellerState/sellerDistrict fields
 * (Order / Product documents) inside the scope.
 */
function buildSellerGeoScopeFragment(scope) {
  if (!scope || scope.isGlobalManager) return {};
  if (!scope.isRegionalManager || !scope.hasJurisdiction) return { _id: null };
  if (scope.role === 'spm') {
    return { sellerState: { $in: scope.states.map(exactInsensitiveRegex) } };
  }
  return {
    $or: scope.districts.map((d) => ({
      sellerState: exactInsensitiveRegex(d.state),
      sellerDistrict: exactInsensitiveRegex(d.district),
    })),
  };
}

module.exports = {
  GLOBAL_MANAGER_ROLES,
  REGIONAL_MANAGER_ROLES,
  SPM_TARGET_ROLES,
  DPM_TARGET_ROLES,
  getEffectiveRole,
  getRegionalScope,
  escapeRegex,
  exactInsensitiveRegex,
  locationInScope,
  getUserGeography,
  isUserInRegionalScope,
  hasUnassignedGeography,
  canRegionalManagerAccessUser,
  regionalDenialMessage,
  buildRegionalUserFilter,
  buildLocationScopeFragment,
  buildSellerGeoScopeFragment,
};
