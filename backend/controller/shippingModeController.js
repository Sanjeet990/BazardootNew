const ShippingMode = require('../models/ShippingMode');

const VALID_SCOPES = ['Same Pin', 'Same District', 'Same State', 'All India'];

function sanitizePricingRules(rules) {
  if (!Array.isArray(rules)) return [];
  return rules.map((r) => ({
    minWeight: Number(r.minWeight) || 0,
    maxWeight: Number(r.maxWeight) || 0,
    length: Number(r.length) || 0,
    width: Number(r.width) || 0,
    height: Number(r.height) || 0,
    minPrice: Number(r.minPrice) || 0,
    maxPrice: Number(r.maxPrice) || 0,
    shippingCharge: Number(r.shippingCharge) || 0,
    courierShippingCharge: Number(r.courierShippingCharge) || 0,
  }));
}

/**
 * GET /api/shipping-modes
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getShippingModes = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();

    const filter = {};
    if (search) {
      filter.$or = [
        { shippingName: { $regex: search, $options: 'i' } },
        { scope: { $regex: search, $options: 'i' } },
        { shippingTime: { $regex: search, $options: 'i' } },
        { deliveryTime: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total, instantMode] = await Promise.all([
      ShippingMode.find(filter)
        .sort({ isInstantShipping: -1, createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ShippingMode.countDocuments(filter),
      ShippingMode.findOne({ isInstantShipping: true }).select('_id shippingName'),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      instantShippingMode: instantMode || null,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getShippingModes Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve shipping modes.',
    });
  }
};

/**
 * GET /api/shipping-modes/:id
 * Fetch a single shipping mode + current instantShippingMode
 */
exports.getShippingModeById = async (req, res) => {
  try {
    const { id } = req.params;
    const [mode, instantMode] = await Promise.all([
      ShippingMode.findById(id),
      ShippingMode.findOne({ isInstantShipping: true }).select('_id shippingName'),
    ]);

    if (!mode) {
      return res.status(404).json({
        status: 'error',
        message: 'Shipping mode not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: mode,
      instantShippingMode: instantMode || null,
    });
  } catch (error) {
    console.error('getShippingModeById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve shipping mode.',
    });
  }
};

/**
 * POST /api/shipping-modes
 * Restricted to Super Admin & Admin
 */
exports.createShippingMode = async (req, res) => {
  try {
    const {
      shippingName,
      shippingTime,
      deliveryTime,
      isInstantShipping,
      isFreeShipping,
      scope,
      pricingRules,
    } = req.body;

    if (!shippingName || !shippingTime || !deliveryTime) {
      return res.status(400).json({
        status: 'error',
        message: 'Shipping name, shipping time, and delivery time are required.',
      });
    }

    if (!VALID_SCOPES.includes(scope)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid scope of shipping.',
      });
    }

    const rules = sanitizePricingRules(pricingRules);
    if (rules.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'At least one pricing condition row is required.',
      });
    }

    if (Boolean(isInstantShipping)) {
      const existingInstant = await ShippingMode.findOne({ isInstantShipping: true });
      if (existingInstant) {
        return res.status(400).json({
          status: 'error',
          message: `${existingInstant.shippingName} is already set as instant shipping method. You must unselect it before setting this up.`,
        });
      }
    }

    const created = await ShippingMode.create({
      shippingName: String(shippingName).trim(),
      shippingTime: String(shippingTime).trim(),
      deliveryTime: String(deliveryTime).trim(),
      isInstantShipping: Boolean(isInstantShipping),
      isFreeShipping: Boolean(isFreeShipping),
      scope,
      pricingRules: rules,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Shipping mode created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createShippingMode Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create shipping mode.',
    });
  }
};

/**
 * PUT /api/shipping-modes/:id
 * Restricted to Super Admin & Admin
 */
exports.updateShippingMode = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      shippingName,
      shippingTime,
      deliveryTime,
      isInstantShipping,
      isFreeShipping,
      scope,
      pricingRules,
    } = req.body;

    const mode = await ShippingMode.findById(id);
    if (!mode) {
      return res.status(404).json({
        status: 'error',
        message: 'Shipping mode not found.',
      });
    }

    if (scope !== undefined && !VALID_SCOPES.includes(scope)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid scope of shipping.',
      });
    }

    if (Boolean(isInstantShipping)) {
      const existingInstant = await ShippingMode.findOne({
        isInstantShipping: true,
        _id: { $ne: id },
      });
      if (existingInstant) {
        return res.status(400).json({
          status: 'error',
          message: `${existingInstant.shippingName} is already set as instant shipping method. You must unselect it before setting this up.`,
        });
      }
    }

    if (shippingName !== undefined) mode.shippingName = String(shippingName).trim();
    if (shippingTime !== undefined) mode.shippingTime = String(shippingTime).trim();
    if (deliveryTime !== undefined) mode.deliveryTime = String(deliveryTime).trim();
    if (isInstantShipping !== undefined) mode.isInstantShipping = Boolean(isInstantShipping);
    if (isFreeShipping !== undefined) mode.isFreeShipping = Boolean(isFreeShipping);
    if (scope !== undefined) mode.scope = scope;
    if (pricingRules !== undefined) {
      const rules = sanitizePricingRules(pricingRules);
      if (rules.length === 0) {
        return res.status(400).json({
          status: 'error',
          message: 'At least one pricing condition row is required.',
        });
      }
      mode.pricingRules = rules;
    }

    await mode.save();

    return res.status(200).json({
      status: 'success',
      message: 'Shipping mode updated successfully.',
      data: mode,
    });
  } catch (error) {
    console.error('updateShippingMode Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update shipping mode.',
    });
  }
};

/**
 * DELETE /api/shipping-modes/:id
 * Restricted to Super Admin & Admin
 */
exports.deleteShippingMode = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await ShippingMode.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Shipping mode not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Shipping mode deleted successfully.',
    });
  } catch (error) {
    console.error('deleteShippingMode Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete shipping mode.',
    });
  }
};
