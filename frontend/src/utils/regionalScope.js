/**
 * Regional (SPM / DPM) jurisdiction helpers — frontend mirror of
 * `backend/utils/regionalScope.js` (the backend remains the enforcer;
 * these helpers only shape the UI so regional managers never see actions
 * the API would reject).
 *
 * - SPM (`spm`): manages sellers, franchises and DPMs of assigned state(s).
 * - DPM (`dpm`): manages sellers and franchises of assigned district(s).
 *
 * Target geography: seller -> sellerStoreAddress, franchise ->
 * franchiseOfficeAddress, dpm -> assignedDistricts.
 */

export const GLOBAL_MANAGER_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'customer_support_agent',
];

export const REGIONAL_MANAGER_ROLES = ['spm', 'dpm'];

export function isRegionalManagerRole(role) {
  return REGIONAL_MANAGER_ROLES.includes(role);
}

export function isGlobalManagerRole(role) {
  return GLOBAL_MANAGER_ROLES.includes(role);
}

/** Roles a regional manager may manage (and create). */
export function regionalTargetRolesForRole(role) {
  if (role === 'spm') return ['seller', 'franchise', 'dpm'];
  if (role === 'dpm') return ['seller', 'franchise'];
  return [];
}

const norm = (v) => String(v || '').trim().toLowerCase();

export function getRegionalScope(user, activeRole) {
  const role = activeRole || '';
  const isRegionalManager = isRegionalManagerRole(role);
  const states =
    role === 'spm'
      ? [...new Set((Array.isArray(user?.assignedStates) ? user.assignedStates : []).map((s) => String(s).trim()).filter(Boolean))]
      : [];
  const districts =
    role === 'dpm'
      ? (Array.isArray(user?.assignedDistricts) ? user.assignedDistricts : [])
          .filter((d) => d && String(d.state || '').trim() && String(d.district || '').trim())
          .map((d) => ({ state: String(d.state).trim(), district: String(d.district).trim() }))
      : [];
  return {
    role,
    userId: user?._id || user?.id || null,
    isRegionalManager,
    isGlobalManager: isGlobalManagerRole(role) || role === 'super_admin',
    states,
    districts,
    allowedTargetRoles: regionalTargetRolesForRole(role),
    hasJurisdiction: role === 'spm' ? states.length > 0 : role === 'dpm' ? districts.length > 0 : false,
  };
}

/** Does a (state, district) pair fall inside this regional scope? */
export function locationInRegionalScope(scope, state, district) {
  if (!scope || !scope.isRegionalManager) return true;
  if (scope.role === 'spm') {
    const s = norm(state);
    return Boolean(s) && scope.states.some((st) => norm(st) === s);
  }
  const s = norm(state);
  const d = norm(district);
  if (!s || !d) return false;
  return scope.districts.some((dd) => norm(dd.state) === s && norm(dd.district) === d);
}

/** True when the target user sits inside the manager's jurisdiction. */
export function isTargetInRegionalScope(scope, target) {
  if (!scope || !target) return false;
  if (!scope.isRegionalManager) return true;
  const roles = Array.isArray(target.roles) ? target.roles : [];
  if (roles.includes('seller') && scope.allowedTargetRoles.includes('seller')) {
    if (locationInRegionalScope(scope, target.sellerStoreAddress?.state, target.sellerStoreAddress?.district)) {
      return true;
    }
  }
  if (roles.includes('franchise') && scope.allowedTargetRoles.includes('franchise')) {
    if (locationInRegionalScope(scope, target.franchiseOfficeAddress?.state, target.franchiseOfficeAddress?.district)) {
      return true;
    }
  }
  if (roles.includes('dpm') && scope.allowedTargetRoles.includes('dpm')) {
    const districts = Array.isArray(target.assignedDistricts) ? target.assignedDistricts : [];
    if (districts.some((d) => locationInRegionalScope(scope, d.state, d.district))) return true;
  }
  return false;
}

/** True when a manageable target has no geography assigned yet. */
export function hasUnassignedGeography(scope, target) {
  if (!scope || !target || !scope.isRegionalManager) return false;
  const roles = Array.isArray(target.roles) ? target.roles : [];
  if (roles.includes('seller') && scope.allowedTargetRoles.includes('seller')) {
    if (!target.sellerStoreAddress?.state && !target.sellerStoreAddress?.district) return true;
  }
  if (roles.includes('franchise') && scope.allowedTargetRoles.includes('franchise')) {
    if (!target.franchiseOfficeAddress?.state && !target.franchiseOfficeAddress?.district) return true;
  }
  if (roles.includes('dpm') && scope.allowedTargetRoles.includes('dpm')) {
    if (!Array.isArray(target.assignedDistricts) || target.assignedDistricts.length === 0) return true;
  }
  return false;
}

/** Frontend action-visibility check (backend enforces the same rule). */
export function canRegionalManageTarget(scope, target, { allowUnassigned = false } = {}) {
  if (!scope || !target) return false;
  if (scope.isGlobalManager) return true;
  if (!scope.isRegionalManager) return false;
  const targetId = String(target._id || target.id || '');
  if (targetId && scope.userId && targetId === String(scope.userId)) return true;
  if (isTargetInRegionalScope(scope, target)) return true;
  if (allowUnassigned && hasUnassignedGeography(scope, target)) return true;
  return false;
}

/** Short human label, e.g. "Bihar" (SPM) or "Patna (Bihar)" (DPM). */
export function formatRegionalScopeLabel(scope) {
  if (!scope) return '';
  if (scope.role === 'spm') return scope.states.join(', ');
  if (scope.role === 'dpm') {
    return scope.districts.map((d) => `${d.district} (${d.state})`).join(', ');
  }
  return '';
}
