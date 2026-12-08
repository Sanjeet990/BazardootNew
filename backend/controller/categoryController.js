const mongoose = require('mongoose');
const Category = require('../models/Category');
const GstSlab = require('../models/GstSlab');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildNameRegex(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

function buildSearchRegex(value) {
  return new RegExp(escapeRegex(String(value).trim()), 'i');
}

/** Resolve an optional GST slab id, returning null when none was selected. */
async function resolveGstSlab(value) {
  if (value === undefined || value === null || value === '') return null;
  if (!mongoose.Types.ObjectId.isValid(String(value))) {
    const error = new Error('The selected GST slab was not found.');
    error.statusCode = 400;
    throw error;
  }
  const slab = await GstSlab.findById(String(value));
  if (!slab) {
    const error = new Error('The selected GST slab was not found.');
    error.statusCode = 400;
    throw error;
  }
  return slab._id;
}

function parsePlatformCommission(value) {
  if (value === undefined || value === null || value === '') return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    const error = new Error('Platform commission must be a non-negative amount.');
    error.statusCode = 400;
    throw error;
  }
  return Math.round(amount * 100) / 100;
}

/**
 * GET /api/categories
 * Supports pagination (?page=1&limit=15) and server-side search (?search=...)
 */
exports.getCategories = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();
    const parent = (req.query.parent || '').trim();

    const filter = {};
    if (parent) {
      filter.parents = { $in: [parent] };
    }
    if (search) {
      filter.$or = [
        { name: { $regex: buildSearchRegex(search) } },
        { description: { $regex: buildSearchRegex(search) } },
      ];
    }

    const [items, total] = await Promise.all([
      Category.find(filter)
        .populate('gstSlab', 'label rate')
        .sort({ createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Category.countDocuments(filter),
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
    console.error('getCategories Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve categories.',
    });
  }
};

/**
 * GET /api/categories/:id
 */
exports.getCategoryById = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findById(id).populate('gstSlab', 'label rate');

    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: category,
    });
  } catch (error) {
    console.error('getCategoryById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve category.',
    });
  }
};

/**
 * POST /api/categories
 * Restricted to Super Admin & Admin
 */
exports.createCategory = async (req, res) => {
  try {
    const { name, description, parents, coverImage, icon, platformCommission, gstSlab, isActive } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Category name is required.',
      });
    }

    const existing = await Category.findOne({
      name: buildNameRegex(name),
    });
    if (existing) {
      return res.status(400).json({
        status: 'error',
        message: 'A category with this name already exists.',
      });
    }

    const parentIds = Array.isArray(parents)
      ? parents.map((p) => String(p)).filter(Boolean)
      : [];

    for (const parentId of parentIds) {
      const parent = await Category.findById(parentId);
      if (!parent) {
        return res.status(400).json({
          status: 'error',
          message: 'One of the selected parents was not found.',
        });
      }
    }

    const resolvedGstSlab = await resolveGstSlab(gstSlab);
    const resolvedCommission = parsePlatformCommission(platformCommission);

    const created = await Category.create({
      name: String(name).trim(),
      description: String(description || '').trim(),
      parents: parentIds,
      coverImage: String(coverImage || ''),
      icon: String(icon || 'Package'),
      platformCommission: resolvedCommission,
      gstSlab: resolvedGstSlab,
      isActive: Boolean(isActive),
    });

    return res.status(201).json({
      status: 'success',
      message: 'Category created successfully.',
      data: created,
    });
  } catch (error) {
    console.error('createCategory Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode ? error.message : 'Failed to create category.',
    });
  }
};

/**
 * PUT /api/categories/:id
 * Restricted to Super Admin & Admin
 */
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, parents, coverImage, icon, platformCommission, gstSlab, isActive } = req.body;

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found.',
      });
    }

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({
          status: 'error',
          message: 'Category name cannot be empty.',
        });
      }
      const existing = await Category.findOne({
        _id: { $ne: id },
        name: buildNameRegex(name),
      });
      if (existing) {
        return res.status(400).json({
          status: 'error',
          message: 'A category with this name already exists.',
        });
      }
      category.name = String(name).trim();
    }

    if (description !== undefined) category.description = String(description || '').trim();
    if (coverImage !== undefined) category.coverImage = String(coverImage || '');
    if (icon !== undefined) category.icon = String(icon || 'Package');
    if (platformCommission !== undefined) category.platformCommission = parsePlatformCommission(platformCommission);
    if (gstSlab !== undefined) category.gstSlab = await resolveGstSlab(gstSlab);
    if (isActive !== undefined) category.isActive = Boolean(isActive);

    if (parents !== undefined) {
      const parentIds = Array.isArray(parents)
        ? parents.map((p) => String(p)).filter(Boolean)
        : [];
      for (const parentId of parentIds) {
        const parent = await Category.findById(parentId);
        if (!parent) {
          return res.status(400).json({
            status: 'error',
            message: 'One of the selected parents was not found.',
          });
        }
      }
      category.parents = parentIds;
    }

    await category.save();

    return res.status(200).json({
      status: 'success',
      message: 'Category updated successfully.',
      data: category,
    });
  } catch (error) {
    console.error('updateCategory Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode ? error.message : 'Failed to update category.',
    });
  }
};

/**
 * DELETE /api/categories/:id
 * Restricted to Super Admin & Admin
 */
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found.',
      });
    }

    // Detach the deleted category from any other category's parents list.
    await Category.updateMany({ parents: id }, { $pull: { parents: id } });

    return res.status(200).json({
      status: 'success',
      message: 'Category deleted successfully.',
    });
  } catch (error) {
    console.error('deleteCategory Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete category.',
    });
  }
};
