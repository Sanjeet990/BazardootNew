const Role = require('../models/Role');
const DocumentType = require('../models/DocumentType');

/**
 * Load active roles and document types lookup maps once per list/detail request.
 */
async function loadCompletenessDictionaries() {
  const [roles, docTypes] = await Promise.all([
    Role.find({}).select('name requiredDocuments').lean(),
    DocumentType.find({}).select('code name').lean(),
  ]);

  const rolesByName = new Map();
  for (const r of roles) {
    if (r.name) rolesByName.set(String(r.name).trim().toLowerCase(), r);
  }

  const docTypesByCode = new Map();
  for (const dt of docTypes) {
    if (dt.code) docTypesByCode.set(String(dt.code).trim().toLowerCase(), dt);
  }

  return { rolesByName, docTypesByCode };
}

/**
 * Evaluate whether a user account is incomplete based on:
 * - Jurisdiction / service area for eligible roles (SPM, DPM, Seller, Franchise)
 * - Store / Office address & PIN code for Seller and Franchise
 * - Mandatory GST Number for Seller and Franchise
 * - Store timing (open/close or 24 hours) for Seller
 * - Mandatory required documents across all assigned roles
 */
function evaluateUserCompleteness(user, rolesByName = new Map(), docTypesByCode = new Map()) {
  const reasons = [];
  const roles = Array.isArray(user?.roles) ? user.roles : ['customer'];

  // 1. SPM jurisdiction states
  if (roles.includes('spm')) {
    if (!Array.isArray(user.assignedStates) || user.assignedStates.length === 0) {
      reasons.push('SPM jurisdiction state(s) not selected');
    }
  }

  // 2. DPM jurisdiction districts
  if (roles.includes('dpm')) {
    if (!Array.isArray(user.assignedDistricts) || user.assignedDistricts.length === 0) {
      reasons.push('DPM jurisdiction district(s) not selected');
    }
  }

  // 3. Seller: serviceable area, store address + PIN, GST, and store timing
  if (roles.includes('seller')) {
    const areas = user.sellerServiceAreas || {};
    const hasSellerArea =
      Boolean(areas.isAllIndia) ||
      (Array.isArray(areas.states) && areas.states.length > 0) ||
      (Array.isArray(areas.districts) && areas.districts.length > 0) ||
      (Array.isArray(areas.pincodes) && areas.pincodes.length > 0);
    if (!hasSellerArea) {
      reasons.push('Seller serviceable area not selected');
    }

    const storeAddr = user.sellerStoreAddress || {};
    const hasStoreAddr = Boolean(
      storeAddr.addressLine1 &&
      storeAddr.city &&
      storeAddr.district &&
      storeAddr.state &&
      storeAddr.pincode
    );
    if (!hasStoreAddr) {
      reasons.push('Seller store address & PIN not added');
    }

    if (
      hasStoreAddr &&
      (storeAddr.latitude === null ||
        storeAddr.latitude === undefined ||
        storeAddr.longitude === null ||
        storeAddr.longitude === undefined)
    ) {
      reasons.push('Seller store exact location (latitude & longitude) not set');
    }

    if (!storeAddr.gstNumber || !String(storeAddr.gstNumber).trim()) {
      reasons.push('Seller GST number not provided');
    }

    const timing = storeAddr.storeTiming || {};
    const hasStoreTiming =
      Boolean(timing.is24Hours) ||
      Boolean(timing.openTime && timing.closeTime);
    if (!hasStoreTiming) {
      reasons.push('Seller store timing (open/close or 24h) not set');
    }
  }

  // 4. Franchise: geofence area, office address + PIN, and GST
  if (roles.includes('franchise')) {
    const ring = user.franchiseServiceArea?.geometry?.coordinates?.[0] || [];
    if (!Array.isArray(ring) || ring.length < 4) {
      reasons.push('Franchise geofence area not selected');
    }

    const officeAddr = user.franchiseOfficeAddress || {};
    const hasOfficeAddr = Boolean(
      officeAddr.addressLine1 &&
      officeAddr.city &&
      officeAddr.district &&
      officeAddr.state &&
      officeAddr.pincode
    );
    if (!hasOfficeAddr) {
      reasons.push('Franchise office address & PIN not added');
    }

    if (
      hasOfficeAddr &&
      (officeAddr.latitude === null ||
        officeAddr.latitude === undefined ||
        officeAddr.longitude === null ||
        officeAddr.longitude === undefined)
    ) {
      reasons.push('Franchise office exact location (latitude & longitude) not set');
    }

    if (!officeAddr.gstNumber || !String(officeAddr.gstNumber).trim()) {
      reasons.push('Franchise GST number not provided');
    }
  }

  // 5. Mandatory required documents across all assigned roles
  const uploadedCodes = new Set(
    (Array.isArray(user.documents) ? user.documents : [])
      .map((d) => String(d?.code || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const missingDocNames = [];
  const seenMissingCodes = new Set();

  for (const roleKey of roles) {
    const roleDoc = rolesByName.get(String(roleKey).trim().toLowerCase());
    const reqDocs = Array.isArray(roleDoc?.requiredDocuments) ? roleDoc.requiredDocuments : [];

    for (const reqDoc of reqDocs) {
      const isMandatory = typeof reqDoc === 'string' ? true : reqDoc?.isMandatory !== false;
      if (!isMandatory) continue;

      const rawCode =
        typeof reqDoc === 'string'
          ? reqDoc
          : reqDoc?.code || reqDoc?.documentType?.code || '';
      const codeKey = String(rawCode).trim().toLowerCase();
      if (!codeKey || seenMissingCodes.has(codeKey)) continue;

      if (!uploadedCodes.has(codeKey)) {
        seenMissingCodes.add(codeKey);
        const dt = docTypesByCode.get(codeKey);
        const docName =
          dt?.name ||
          codeKey
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());
        missingDocNames.push(docName);
      }
    }
  }

  if (missingDocNames.length > 0) {
    reasons.push(`Missing required document(s): ${missingDocNames.join(', ')}`);
  }

  return {
    isIncomplete: reasons.length > 0,
    incompleteReasons: reasons,
  };
}

module.exports = {
  loadCompletenessDictionaries,
  evaluateUserCompleteness,
};
