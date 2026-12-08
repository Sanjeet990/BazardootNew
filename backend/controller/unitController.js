const Unit = require('../models/Unit');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildNameRegex(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

/**
 * GET /api/units
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getUnits = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();

    const filter = {};
    if (search) {
      filter.$or = [
        { unitName: { $regex: search, $options: 'i' } },
        { symbol: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Unit.find(filter)
        .sort({ createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Unit.countDocuments(filter),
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
    console.error('getUnits Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve units.',
    });
  }
};

/**
 * GET /api/units/:id
 * Fetch a single unit
 */
exports.getUnitById = async (req, res) => {
  try {
    const { id } = req.params;
    const unit = await Unit.findById(id);

    if (!unit) {
      return res.status(404).json({
        status: 'error',
        message: 'Unit not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: unit,
    });
  } catch (error) {
    console.error('getUnitById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve unit.',
    });
  }
};

/**
 * POST /api/units
 * Restricted to Super Admin & Admin
 */
exports.createUnit = async (req, res) => {
  try {
    const { unitName, symbol, isActive } = req.body;

    if (!unitName || !String(unitName).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Unit name is required.',
      });
    }

    const existing = await Unit.findOne({
      unitName: buildNameRegex(unitName),
    });
    if (existing) {
      return res.status(400).json({
        status: 'error',
        message: 'A unit with this name already exists.',
      });
    }

    const created = await Unit.create({
      unitName: String(unitName).trim(),
      symbol: String(symbol || '').trim(),
      isActive: Boolean(isActive),
    });

    return res.status(201).json({
      status: 'success',
      message: 'Unit created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createUnit Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create unit.',
    });
  }
};

/**
 * PUT /api/units/:id
 * Restricted to Super Admin & Admin
 */
exports.updateUnit = async (req, res) => {
  try {
    const { id } = req.params;
    const { unitName, symbol, isActive } = req.body;

    const unit = await Unit.findById(id);
    if (!unit) {
      return res.status(404).json({
        status: 'error',
        message: 'Unit not found.',
      });
    }

    if (unitName !== undefined && !String(unitName).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Unit name cannot be empty.',
      });
    }

    if (unitName) {
      const existing = await Unit.findOne({
        _id: { $ne: id },
        unitName: buildNameRegex(unitName),
      });
      if (existing) {
        return res.status(400).json({
          status: 'error',
          message: 'A unit with this name already exists.',
        });
      }
      unit.unitName = String(unitName).trim();
    }

    if (symbol !== undefined) unit.symbol = String(symbol || '').trim();
    if (isActive !== undefined) unit.isActive = Boolean(isActive);

    await unit.save();

    return res.status(200).json({
      status: 'success',
      message: 'Unit updated successfully.',
      data: unit,
    });
  } catch (error) {
    console.error('updateUnit Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update unit.',
    });
  }
};

/**
 * DELETE /api/units/:id
 * Restricted to Super Admin & Admin
 */
exports.deleteUnit = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Unit.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Unit not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Unit deleted successfully.',
    });
  } catch (error) {
    console.error('deleteUnit Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete unit.',
    });
  }
};
