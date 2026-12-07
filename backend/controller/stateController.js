const State = require('../models/State');

/**
 * 1. Get all States & Union Territories of India with all districts
 * GET /api/states?type=&search=
 */
async function getStates(req, res) {
  try {
    const { type, search } = req.query;
    const query = { isActive: true };

    if (type) {
      query.type = type;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { code: regex }, { districts: regex }];
    }

    const states = await State.find(query).sort({ name: 1 });

    return res.status(200).json({
      status: 'success',
      data: {
        states,
        total: states.length,
      },
    });
  } catch (error) {
    console.error('[Get States Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch states and districts',
    });
  }
}

/**
 * 2. Get State by code or id
 * GET /api/states/:identifier
 */
async function getStateById(req, res) {
  try {
    const { identifier } = req.params;
    const query = identifier.length === 2
      ? { code: identifier.toUpperCase() }
      : { _id: identifier };

    const state = await State.findOne(query);
    if (!state) {
      return res.status(404).json({
        status: 'fail',
        message: 'State not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { state },
    });
  } catch (error) {
    console.error('[Get State Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch state details',
    });
  }
}

module.exports = {
  getStates,
  getStateById,
};
