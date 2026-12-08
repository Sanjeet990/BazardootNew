const GstSlab = require('../models/GstSlab');
const Category = require('../models/Category');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseRate(value) {
  const rate = Number(value);
  return Number.isFinite(rate) ? Math.round(rate * 100) / 100 : NaN;
}

/**
 * GET /api/gst
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getGstSlabs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();

    const filter = {};
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ label: regex }, { description: regex }, { rate: regex }];
    }

    const [items, total] = await Promise.all([
      GstSlab.find(filter).sort({ rate: 1 }).skip((page - 1) * limit).limit(limit),
      GstSlab.countDocuments(filter),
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
    console.error('getGstSlabs Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve GST slabs.' });
  }
};

/**
 * GET /api/gst/select — lightweight list for dropdowns (all active slabs)
 */
exports.getGstSlabOptions = async (_req, res) => {
  try {
    const items = await GstSlab.find({ isActive: true }).sort({ rate: 1 }).select('label rate');
    return res.status(200).json({ status: 'success', data: items });
  } catch (error) {
    console.error('getGstSlabOptions Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve GST slab options.' });
  }
};

/**
 * GET /api/gst/:id
 */
exports.getGstSlabById = async (req, res) => {
  try {
    const slab = await GstSlab.findById(req.params.id);
    if (!slab) {
      return res.status(404).json({ status: 'error', message: 'GST slab not found.' });
    }
    return res.status(200).json({ status: 'success', data: slab });
  } catch (error) {
    console.error('getGstSlabById Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve GST slab.' });
  }
};

/**
 * POST /api/gst
 */
exports.createGstSlab = async (req, res) => {
  try {
    const { label, rate, description, isActive } = req.body;
    if (!label || !String(label).trim()) {
      return res.status(400).json({ status: 'error', message: 'GST label is required.' });
    }

    const parsedRate = parseRate(rate);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Enter a valid GST rate between 0 and 100.',
      });
    }

    const cleanLabel = String(label).trim();
    const duplicate = await GstSlab.findOne({
      $or: [
        { label: new RegExp(`^${escapeRegex(cleanLabel)}$`, 'i') },
        { rate: parsedRate },
      ],
    });
    if (duplicate) {
      return res.status(400).json({
        status: 'error',
        message: 'A GST slab with this label or rate already exists.',
      });
    }

    const created = await GstSlab.create({
      label: cleanLabel,
      rate: parsedRate,
      description: String(description || '').trim(),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      isSystem: false,
    });

    return res.status(201).json({
      status: 'success',
      message: 'GST slab created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createGstSlab Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to create GST slab.' });
  }
};

/**
 * PUT /api/gst/:id
 */
exports.updateGstSlab = async (req, res) => {
  try {
    const slab = await GstSlab.findById(req.params.id);
    if (!slab) {
      return res.status(404).json({ status: 'error', message: 'GST slab not found.' });
    }

    const { label, rate, description, isActive } = req.body;

    if (label !== undefined) {
      if (!String(label).trim()) {
        return res.status(400).json({ status: 'error', message: 'GST label cannot be empty.' });
      }
      const duplicate = await GstSlab.findOne({
        _id: { $ne: slab._id },
        label: new RegExp(`^${escapeRegex(String(label).trim())}$`, 'i'),
      });
      if (duplicate) {
        return res.status(400).json({ status: 'error', message: 'A GST slab with this label already exists.' });
      }
      slab.label = String(label).trim();
    }

    if (rate !== undefined) {
      const parsedRate = parseRate(rate);
      if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
        return res.status(400).json({ status: 'error', message: 'Enter a valid GST rate between 0 and 100.' });
      }
      const duplicate = await GstSlab.findOne({ _id: { $ne: slab._id }, rate: parsedRate });
      if (duplicate) {
        return res.status(400).json({ status: 'error', message: 'A GST slab with this rate already exists.' });
      }
      slab.rate = parsedRate;
    }

    if (description !== undefined) slab.description = String(description || '').trim();
    if (isActive !== undefined) slab.isActive = Boolean(isActive);

    await slab.save();

    return res.status(200).json({
      status: 'success',
      message: 'GST slab updated successfully.',
      data: slab,
    });
  } catch (error) {
    console.error('updateGstSlab Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update GST slab.' });
  }
};

/**
 * DELETE /api/gst/:id
 * Detaches the slab from any category that references it.
 */
exports.deleteGstSlab = async (req, res) => {
  try {
    const deleted = await GstSlab.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ status: 'error', message: 'GST slab not found.' });
    }
    await Category.updateMany({ gstSlab: req.params.id }, { $set: { gstSlab: null } });
    return res.status(200).json({
      status: 'success',
      message: 'GST slab deleted successfully.',
    });
  } catch (error) {
    console.error('deleteGstSlab Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete GST slab.' });
  }
};
