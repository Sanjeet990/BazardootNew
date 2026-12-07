const DocumentType = require('../models/DocumentType');
const Role = require('../models/Role');

/**
 * 1. Get all document types with server-side search and pagination
 * GET /api/document-types?search=&page=&limit=
 */
async function getDocumentTypes(req, res) {
  try {
    const { search = '', page = 1, limit = 15 } = req.query;
    const query = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { code: regex }, { description: regex }];
    }

    const total = await DocumentType.countDocuments(query);
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 15);
    const skip = (pageNum - 1) * limitNum;

    const documentTypes = await DocumentType.find(query)
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      status: 'success',
      data: {
        documentTypes,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[Get Document Types Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch document types',
    });
  }
}

/**
 * 2. Create Document Type
 * POST /api/document-types
 */
async function createDocumentType(req, res) {
  try {
    const { name, code, description = '', isRequired = false, isActive = true } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        status: 'fail',
        message: 'Document name is required',
      });
    }

    const cleanCode = (code || name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    const existing = await DocumentType.findOne({
      $or: [{ name: name.trim() }, { code: cleanCode }],
    });

    if (existing) {
      return res.status(400).json({
        status: 'fail',
        message: 'A document type with this name or code already exists',
      });
    }

    const documentType = await DocumentType.create({
      name: name.trim(),
      code: cleanCode,
      description: description.trim(),
      isRequired: Boolean(isRequired),
      isActive: Boolean(isActive),
    });

    return res.status(201).json({
      status: 'success',
      message: 'Document type created successfully',
      data: { documentType },
    });
  } catch (error) {
    console.error('[Create Document Type Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create document type',
    });
  }
}

/**
 * 3. Update Document Type
 * PUT /api/document-types/:id
 */
async function updateDocumentType(req, res) {
  try {
    const { id } = req.params;
    const { name, code, description, isRequired, isActive } = req.body;

    const documentType = await DocumentType.findById(id);
    if (!documentType) {
      return res.status(404).json({
        status: 'fail',
        message: 'Document type not found',
      });
    }

    if (name && name.trim()) {
      documentType.name = name.trim();
    }

    if (code && code.trim()) {
      const cleanCode = code.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const existing = await DocumentType.findOne({
        code: cleanCode,
        _id: { $ne: id },
      });
      if (existing) {
        return res.status(400).json({
          status: 'fail',
          message: 'Another document type already uses this code',
        });
      }
      documentType.code = cleanCode;
    }

    if (description !== undefined) {
      documentType.description = description.trim();
    }
    if (typeof isRequired === 'boolean') {
      documentType.isRequired = isRequired;
    }
    if (typeof isActive === 'boolean') {
      documentType.isActive = isActive;
    }

    await documentType.save();

    return res.status(200).json({
      status: 'success',
      message: 'Document type updated successfully',
      data: { documentType },
    });
  } catch (error) {
    console.error('[Update Document Type Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update document type',
    });
  }
}

/**
 * 4. Delete Document Type
 * DELETE /api/document-types/:id
 */
async function deleteDocumentType(req, res) {
  try {
    const { id } = req.params;

    const documentType = await DocumentType.findById(id);
    if (!documentType) {
      return res.status(404).json({
        status: 'fail',
        message: 'Document type not found',
      });
    }

    // Check if any role mandates this document type
    const rolesUsing = await Role.find({
      requiredDocuments: { $in: [documentType.code, documentType._id.toString()] },
    });

    if (rolesUsing.length > 0) {
      const roleNames = rolesUsing.map((r) => r.displayName).join(', ');
      return res.status(400).json({
        status: 'fail',
        message: `Cannot delete '${documentType.name}'. It is required by role(s): ${roleNames}`,
      });
    }

    await DocumentType.deleteOne({ _id: id });

    return res.status(200).json({
      status: 'success',
      message: 'Document type deleted successfully',
      data: { id },
    });
  } catch (error) {
    console.error('[Delete Document Type Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete document type',
    });
  }
}

module.exports = {
  getDocumentTypes,
  createDocumentType,
  updateDocumentType,
  deleteDocumentType,
};
