const User = require('../models/User');
const State = require('../models/State');
const {
  getRegionalScope,
  canRegionalManagerAccessUser,
  regionalDenialMessage,
  locationInScope,
} = require('../utils/regionalScope');

/**
 * Regional guard for address endpoints: only SPM/DPM callers are scoped
 * (to their own region's sellers/franchises); every other existing caller
 * (self-service "me" routes, global managers) keeps prior behaviour.
 * Returns a denial message or null.
 */
function regionalAddressGuard(req, targetUser, options = {}) {
  const scope = getRegionalScope(req);
  if (!scope.isRegionalManager) return null;
  if (canRegionalManagerAccessUser(scope, targetUser, options)) return null;
  return regionalDenialMessage(scope);
}

function denyIfRegionalGuardFails(req, res, targetUser, options) {
  const message = regionalAddressGuard(req, targetUser, options);
  if (!message) return false;
  res.status(403).json({ status: 'fail', message });
  return true;
}

const ALLOWED_LABELS = ['Home', 'Work', 'Other'];
const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const TIME_24H_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const FSSAI_REGEX = /^[0-9]{14}$/;

/**
 * Normalize an Indian mobile number to 10 digits (strips +91 / 0 prefix and formatting).
 */
function normalizeIndianMobile(raw) {
  const digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

/**
 * Validate and normalize an optional latitude/longitude pair.
 * Both coordinates must be supplied together (or both omitted).
 * Returns { error } on validation failure or { latitude, longitude } on success.
 */
function normalizeCoordinates(body = {}) {
  const rawLat = body.latitude;
  const rawLng = body.longitude;
  const hasLat = rawLat !== undefined && rawLat !== null && String(rawLat).trim() !== '';
  const hasLng = rawLng !== undefined && rawLng !== null && String(rawLng).trim() !== '';

  if (!hasLat && !hasLng) {
    return { latitude: null, longitude: null };
  }
  if (hasLat !== hasLng) {
    return { error: 'Latitude and longitude must be provided together' };
  }

  const latitude = Number(rawLat);
  const longitude = Number(rawLng);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { error: 'Latitude must be a valid number between -90 and 90' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { error: 'Longitude must be a valid number between -180 and 180' };
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

/**
 * Validate and normalize an Indian shipping address payload.
 * Returns { error } on validation failure or { data } on success.
 */
async function validateAddressPayload(body) {
  const label = ALLOWED_LABELS.includes(body.label) ? body.label : 'Home';
  const recipientName = String(body.recipientName || '').trim();
  const mobile = normalizeIndianMobile(body.mobile);
  const rawAltMobile = String(body.alternateMobile || '').trim();
  const alternateMobile = rawAltMobile ? normalizeIndianMobile(rawAltMobile) : '';
  const addressLine1 = String(body.addressLine1 || '').trim();
  const addressLine2 = String(body.addressLine2 || '').trim();
  const landmark = String(body.landmark || '').trim();
  const city = String(body.city || '').trim();
  const district = String(body.district || '').trim();
  const state = String(body.state || '').trim();
  const pincode = String(body.pincode || '').trim();
  const deliveryInstructions = String(body.deliveryInstructions || '').trim();
  const hasIsDefault = typeof body.isDefault === 'boolean';
  const isDefault = Boolean(body.isDefault);

  if (!recipientName) {
    return { error: 'Recipient full name is required' };
  }
  if (!INDIAN_MOBILE_REGEX.test(mobile)) {
    return { error: 'Please enter a valid 10-digit Indian mobile number starting with 6-9' };
  }
  if (alternateMobile && !INDIAN_MOBILE_REGEX.test(alternateMobile)) {
    return { error: 'Alternate mobile must be a valid 10-digit Indian mobile number starting with 6-9' };
  }
  if (!addressLine1) {
    return { error: 'Flat / House No. / Building / Street is required' };
  }
  if (!city) {
    return { error: 'City / Town / Village is required' };
  }
  if (!state) {
    return { error: 'State / Union Territory is required' };
  }
  if (!district) {
    return { error: 'District is required' };
  }
  if (!INDIAN_PINCODE_REGEX.test(pincode)) {
    return { error: 'Please enter a valid 6-digit Indian PIN code' };
  }

  const coordinates = normalizeCoordinates(body);
  if (coordinates.error) {
    return { error: coordinates.error };
  }

  // Verify State exists in India States master collection if seeded
  const matchedState = await State.findOne({
    name: { $regex: new RegExp(`^${state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    isActive: true,
  }).lean();

  const canonicalState = matchedState ? matchedState.name : state;

  return {
    data: {
      label,
      recipientName,
      mobile,
      alternateMobile,
      addressLine1,
      addressLine2,
      landmark,
      city,
      district,
      state: canonicalState,
      pincode,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      country: 'India',
      deliveryInstructions,
      hasIsDefault,
      isDefault,
    },
  };
}

/**
 * Sort addresses with default address first, then newest first.
 */
function sortAddresses(addresses = []) {
  return [...addresses].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}

/**
 * 1. Get all shipping addresses for a user
 * GET /api/users/:id/addresses
 */
async function getUserAddresses(req, res) {
  try {
    const user = await User.findById(req.params.id).select(
      'name addresses roles sellerStoreAddress franchiseOfficeAddress assignedDistricts assignedStates'
    );
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;

    return res.status(200).json({
      status: 'success',
      data: {
        addresses: sortAddresses(user.addresses || []),
      },
    });
  } catch (error) {
    console.error('[Get User Addresses Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch user addresses',
    });
  }
}

/**
 * 2. Add a shipping address on behalf of a user
 * POST /api/users/:id/addresses
 */
async function addUserAddress(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;

    const { error, data } = await validateAddressPayload(req.body);
    if (error) {
      return res.status(400).json({ status: 'fail', message: error });
    }

    if (!Array.isArray(user.addresses)) {
      user.addresses = [];
    }

    // First address is always default; otherwise honor requested isDefault
    const makeDefault = user.addresses.length === 0 || data.isDefault;
    if (makeDefault) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    const { hasIsDefault: _ignored, ...addressFields } = data;
    user.addresses.push({
      ...addressFields,
      isDefault: makeDefault,
      addedBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    });

    await user.save({ validateBeforeSave: false });
    const createdAddress = user.addresses[user.addresses.length - 1];

    return res.status(201).json({
      status: 'success',
      message: `Shipping address added for ${user.name}`,
      data: {
        address: createdAddress,
        addresses: sortAddresses(user.addresses),
      },
    });
  } catch (error) {
    console.error('[Add User Address Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to add shipping address',
    });
  }
}

/**
 * 3. Update an existing shipping address for a user
 * PUT /api/users/:id/addresses/:addressId
 */
async function updateUserAddress(req, res) {
  try {
    const { id, addressId } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;

    const targetAddr = (user.addresses || []).id(addressId);
    if (!targetAddr) {
      return res.status(404).json({ status: 'fail', message: 'Address not found' });
    }

    const { error, data } = await validateAddressPayload(req.body);
    if (error) {
      return res.status(400).json({ status: 'fail', message: error });
    }

    const wasDefault = Boolean(targetAddr.isDefault);
    const { hasIsDefault, isDefault, ...addressFields } = data;

    Object.assign(targetAddr, addressFields, {
      updatedBy: req.user?._id || null,
    });

    if (hasIsDefault && isDefault) {
      user.addresses.forEach((addr) => {
        addr.isDefault = addr._id.toString() === addressId;
      });
    } else if (hasIsDefault && !isDefault && wasDefault) {
      // Prevent leaving user with no default when multiple addresses exist
      const other = user.addresses.find((addr) => addr._id.toString() !== addressId);
      if (other) {
        targetAddr.isDefault = false;
        other.isDefault = true;
      } else {
        targetAddr.isDefault = true;
      }
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'Shipping address updated successfully',
      data: {
        address: targetAddr,
        addresses: sortAddresses(user.addresses),
      },
    });
  } catch (error) {
    console.error('[Update User Address Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update shipping address',
    });
  }
}

/**
 * 4. Set an address as default shipping address
 * PATCH /api/users/:id/addresses/:addressId/default
 */
async function setDefaultUserAddress(req, res) {
  try {
    const { id, addressId } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;

    const targetAddr = (user.addresses || []).id(addressId);
    if (!targetAddr) {
      return res.status(404).json({ status: 'fail', message: 'Address not found' });
    }

    user.addresses.forEach((addr) => {
      addr.isDefault = addr._id.toString() === addressId;
    });
    targetAddr.updatedBy = req.user?._id || null;

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'Default shipping address updated',
      data: {
        address: targetAddr,
        addresses: sortAddresses(user.addresses),
      },
    });
  } catch (error) {
    console.error('[Set Default Address Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update default shipping address',
    });
  }
}

/**
 * 5. Delete a shipping address from a user
 * DELETE /api/users/:id/addresses/:addressId
 */
async function deleteUserAddress(req, res) {
  try {
    const { id, addressId } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;

    const targetAddr = (user.addresses || []).id(addressId);
    if (!targetAddr) {
      return res.status(404).json({ status: 'fail', message: 'Address not found' });
    }

    const wasDefault = Boolean(targetAddr.isDefault);
    targetAddr.deleteOne();

    // Auto-promote another address as default if the deleted one was default
    if (wasDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
    }

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'Shipping address deleted successfully',
      data: {
        addresses: sortAddresses(user.addresses),
      },
    });
  } catch (error) {
    console.error('[Delete User Address Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete shipping address',
    });
  }
}

/**
 * Shared handler for updating Seller Store Address or Franchise Office Address.
 * Stores the 6-digit Indian PIN code in its own separate `pincode` field.
 */
async function handleBusinessAddressUpdate(req, res, { roleKey, roleLabel, fieldKey, locationLabel }) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    if (!Array.isArray(user.roles) || !user.roles.includes(roleKey)) {
      return res.status(400).json({
        status: 'fail',
        message: `User does not hold the ${roleLabel} role`,
      });
    }

    // Regional managers may onboard (address not set yet) or manage
    // in-region sellers/franchises, and the resulting address must itself
    // lie inside their jurisdiction.
    if (denyIfRegionalGuardFails(req, res, user, { allowUnassigned: true })) return;
    const regionalScope = getRegionalScope(req);
    if (regionalScope.isRegionalManager) {
      const resultState = String(req.body.state || '').trim();
      const resultDistrict = String(req.body.district || '').trim();
      if (!locationInScope(regionalScope, resultState, resultDistrict)) {
        return res.status(403).json({
          status: 'fail',
          message:
            regionalScope.role === 'dpm'
              ? `DPMs can only set this ${locationLabel.toLowerCase()} inside their assigned district(s).`
              : `SPMs can only set this ${locationLabel.toLowerCase()} inside their assigned state(s).`,
        });
      }
    }

    const businessName = String(req.body.businessName || '').trim();
    const gstNumber = String(req.body.gstNumber || '').trim().toUpperCase();
    const fssaiLicenseNo = String(req.body.fssaiLicenseNo || '').trim();
    const rawContactPhone = String(req.body.contactPhone || '').trim();
    const contactPhone = rawContactPhone ? normalizeIndianMobile(rawContactPhone) : '';
    const addressLine1 = String(req.body.addressLine1 || '').trim();
    const addressLine2 = String(req.body.addressLine2 || '').trim();
    const landmark = String(req.body.landmark || '').trim();
    const city = String(req.body.city || '').trim();
    const district = String(req.body.district || '').trim();
    const state = String(req.body.state || '').trim();
    const pincode = String(req.body.pincode || '').trim();

    if (!gstNumber) {
      return res.status(400).json({
        status: 'fail',
        message: 'GST Number is required',
      });
    }
    if (!GSTIN_REGEX.test(gstNumber)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please enter a valid 15-character Indian GST Number (e.g. 27AAPFU0939F1ZV)',
      });
    }
    if (roleKey === 'seller' && fssaiLicenseNo && !FSSAI_REGEX.test(fssaiLicenseNo)) {
      return res.status(400).json({
        status: 'fail',
        message: 'FSSAI License Number must be a valid 14-digit numeric code',
      });
    }
    if (contactPhone && !INDIAN_MOBILE_REGEX.test(contactPhone)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Contact phone must be a valid 10-digit Indian mobile number starting with 6-9',
      });
    }
    if (!addressLine1) {
      return res.status(400).json({
        status: 'fail',
        message: 'Shop / Office No., Building, or Street address is required',
      });
    }
    if (!city) {
      return res.status(400).json({ status: 'fail', message: 'City / Town / Village is required' });
    }
    if (!state) {
      return res.status(400).json({ status: 'fail', message: 'State / Union Territory is required' });
    }
    if (!district) {
      return res.status(400).json({ status: 'fail', message: 'District is required' });
    }
    if (!INDIAN_PINCODE_REGEX.test(pincode)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please enter a valid 6-digit Indian PIN code',
      });
    }

    const coordinates = normalizeCoordinates(req.body);
    if (coordinates.error) {
      return res.status(400).json({
        status: 'fail',
        message: coordinates.error,
      });
    }

    let storeTimingPayload;
    if (roleKey === 'seller') {
      const rawTiming = req.body.storeTiming && typeof req.body.storeTiming === 'object'
        ? req.body.storeTiming
        : req.body;
      const is24Hours = Boolean(rawTiming.is24Hours);
      const openTime = String(rawTiming.openTime || '').trim();
      const closeTime = String(rawTiming.closeTime || '').trim();

      if (is24Hours) {
        storeTimingPayload = { is24Hours: true, openTime: '', closeTime: '' };
      } else {
        if (!TIME_24H_REGEX.test(openTime) || !TIME_24H_REGEX.test(closeTime)) {
          return res.status(400).json({
            status: 'fail',
            message: 'Please enter valid store open and close times (HH:MM), or select 24 Hours Open',
          });
        }
        if (openTime === closeTime) {
          return res.status(400).json({
            status: 'fail',
            message: 'Open time and close time cannot be the same; select 24 Hours Open instead',
          });
        }
        storeTimingPayload = { is24Hours: false, openTime, closeTime };
      }
    }

    const matchedState = await State.findOne({
      name: { $regex: new RegExp(`^${state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      isActive: true,
    }).lean();

    user[fieldKey] = {
      businessName,
      gstNumber,
      contactPhone,
      addressLine1,
      addressLine2,
      landmark,
      city,
      district,
      state: matchedState ? matchedState.name : state,
      pincode,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      country: 'India',
      ...(roleKey === 'seller'
        ? { fssaiLicenseNo, storeTiming: storeTimingPayload }
        : {}),
      updatedAt: new Date(),
      updatedBy: req.user?._id || null,
    };

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: `${locationLabel} updated for ${user.name}`,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          [fieldKey]: user[fieldKey],
        },
      },
    });
  } catch (error) {
    console.error(`[Update ${locationLabel} Error]:`, error);
    return res.status(500).json({
      status: 'error',
      message: error.message || `Failed to update ${locationLabel.toLowerCase()}`,
    });
  }
}

/**
 * 6. Update Seller Store / Dispatch Address
 * PUT /api/users/:id/seller-store-address
 */
async function updateSellerStoreAddress(req, res) {
  return handleBusinessAddressUpdate(req, res, {
    roleKey: 'seller',
    roleLabel: 'Seller',
    fieldKey: 'sellerStoreAddress',
    locationLabel: 'Seller store address',
  });
}

/**
 * 7. Update Franchise Office / Hub Address
 * PUT /api/users/:id/franchise-office-address
 */
async function updateFranchiseOfficeAddress(req, res) {
  return handleBusinessAddressUpdate(req, res, {
    roleKey: 'franchise',
    roleLabel: 'Franchise',
    fieldKey: 'franchiseOfficeAddress',
    locationLabel: 'Franchise office address',
  });
}

module.exports = {
  getUserAddresses,
  addUserAddress,
  updateUserAddress,
  setDefaultUserAddress,
  deleteUserAddress,
  updateSellerStoreAddress,
  updateFranchiseOfficeAddress,
};
