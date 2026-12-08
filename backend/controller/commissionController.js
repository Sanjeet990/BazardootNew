const Commission = require('../models/Commission');

const ALLOWED_ROLES = ['seller', 'franchise', 'delivery_partner'];
const COMMISSION_TYPES = ['flat', 'percent'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : NaN;
}

/**
 * GET /api/commissions
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getCommissions = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();
    const role = (req.query.role || '').trim();

    const filter = {};
    if (role && ALLOWED_ROLES.includes(role)) filter.role = role;
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ role: regex }, { description: regex }];
    }

    // Keep the seeded order: seller, franchise, delivery partner.
    const order = { seller: 1, franchise: 2, delivery_partner: 3 };
    const [items, total] = await Promise.all([
      Commission.find(filter).lean(),
      Commission.countDocuments(filter),
    ]);
    items.sort((a, b) => (order[a.role] || 99) - (order[b.role] || 99));

    return res.status(200).json({
      status: 'success',
      data: items.slice((page - 1) * limit, (page - 1) * limit + limit),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getCommissions Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve commission configurations.',
    });
  }
};

/**
 * GET /api/commissions/:id
 */
exports.getCommissionById = async (req, res) => {
  try {
    const commission = await Commission.findById(req.params.id);
    if (!commission) {
      return res.status(404).json({ status: 'error', message: 'Commission configuration not found.' });
    }
    return res.status(200).json({ status: 'success', data: commission });
  } catch (error) {
    console.error('getCommissionById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve commission configuration.' });
  }
};

/**
 * POST /api/commissions
 * Restricted to Super Admin & Admin (enforced in the route).
 */
exports.createCommission = async (req, res) => {
  try {
    const { role, commissionType, amount, description, isActive } = req.body;

    if (!role || !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        status: 'error',
        message: 'Select a valid partner role (seller, franchise or delivery_partner).',
      });
    }

    const parsedAmount = parseAmount(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid non-negative commission amount is required.',
      });
    }

    const type = COMMISSION_TYPES.includes(commissionType) ? commissionType : 'flat';
    if (type === 'percent' && parsedAmount > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Percentage commission cannot exceed 100%.',
      });
    }

    const existing = await Commission.findOne({ role });
    if (existing) {
      return res.status(400).json({
        status: 'error',
        message: `A commission configuration for "${role}" already exists. Edit it instead.`,
      });
    }

    const created = await Commission.create({
      role,
      commissionType: type,
      amount: parsedAmount,
      description: String(description || '').trim(),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Commission configuration created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createCommission Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to create commission configuration.' });
  }
};

/**
 * PUT /api/commissions/:id
 */
exports.updateCommission = async (req, res) => {
  try {
    const commission = await Commission.findById(req.params.id);
    if (!commission) {
      return res.status(404).json({ status: 'error', message: 'Commission configuration not found.' });
    }

    const { role, commissionType, amount, description, isActive } = req.body;

    if (role !== undefined) {
      if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).json({
          status: 'error',
          message: 'Select a valid partner role (seller, franchise or delivery_partner).',
        });
      }
      if (role !== commission.role) {
        const existing = await Commission.findOne({ role, _id: { $ne: commission._id } });
        if (existing) {
          return res.status(400).json({
            status: 'error',
            message: `A commission configuration for "${role}" already exists.`,
          });
        }
      }
      commission.role = role;
    }

    if (amount !== undefined) {
      const parsedAmount = parseAmount(amount);
      if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'A valid non-negative commission amount is required.',
        });
      }
      commission.amount = parsedAmount;
    }

    if (commissionType !== undefined) {
      if (!COMMISSION_TYPES.includes(commissionType)) {
        return res.status(400).json({ status: 'error', message: 'Invalid commission type.' });
      }
      commission.commissionType = commissionType;
    }

    if (commission.commissionType === 'percent' && commission.amount > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Percentage commission cannot exceed 100%.',
      });
    }

    if (description !== undefined) commission.description = String(description || '').trim();
    if (isActive !== undefined) commission.isActive = Boolean(isActive);

    await commission.save();

    return res.status(200).json({
      status: 'success',
      message: 'Commission configuration updated successfully.',
      data: commission,
    });
  } catch (error) {
    console.error('updateCommission Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update commission configuration.' });
  }
};

/**
 * DELETE /api/commissions/:id
 */
exports.deleteCommission = async (req, res) => {
  try {
    const deleted = await Commission.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'Commission configuration not found.' });
    }
    return res.status(200).json({
      status: 'success',
      message: 'Commission configuration deleted successfully.',
    });
  } catch (error) {
    console.error('deleteCommission Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete commission configuration.' });
  }
};
