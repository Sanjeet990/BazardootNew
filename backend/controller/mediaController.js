const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const MediaAsset = require('../models/MediaAsset');
const AIConfig = require('../models/AIConfig');
const Product = require('../models/Product');
const { UPLOADS_ROOT } = require('../middleware/uploadMiddleware');
const { enhanceImage, extensionForMime } = require('../utils/imageAiService');

const ITEMS_PER_PAGE = 15;
const MAX_UPLOAD_FILES = 20;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Roles that can see and manage images uploaded by ANY user.
 * Keep in sync with MediaRoute.js and the frontend gallery UI.
 */
const MEDIA_MANAGER_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

/**
 * Mirror the RBAC middleware's active role resolution so ownership scoping is
 * consistent whether the role arrived via the X-Active-Role header or the
 * ?role= query parameter used by <img> URLs.
 */
function getEffectiveRole(req) {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  if (roles.length === 0) return null;

  const requested = String(req.headers['x-active-role'] || '').trim();
  if (requested && roles.includes(requested)) return requested;

  return roles.includes('super_admin') ? 'super_admin' : roles[0];
}

/** True when the user (in their current active role) manages every image. */
function canManageAllMedia(req) {
  return MEDIA_MANAGER_ROLES.includes(getEffectiveRole(req));
}

/**
 * Manage access: full gallery managers, or the uploader themselves.
 * Owners (on-behalf sellers) can see but NOT manage.
 */
function canManageAsset(req, asset) {
  if (canManageAllMedia(req)) return true;
  if (!asset?.uploadedBy || !req.user?._id) return false;
  return String(asset.uploadedBy) === String(req.user._id);
}

/**
 * Read access: managers/uploader, explicit owner, or seller whose product references the asset.
 */
async function canReadAsset(req, asset) {
  if (canManageAsset(req, asset)) return true;
  const userId = req.user?._id;
  if (!userId) return false;
  if (asset?.ownerId && String(asset.ownerId) === String(userId)) return true;
  const role = getEffectiveRole(req);
  if (role === 'seller' && asset?._id) {
    const refIds = await getSellerReferencedMediaIds(userId);
    if (refIds.includes(String(asset._id))) return true;
  }
  return false;
}

function ensureManageAccess(req, res, asset) {
  if (!canManageAsset(req, asset)) {
    res.status(403).json({
      status: 'fail',
      code: 'FORBIDDEN',
      message: 'Access denied: You can only manage images you uploaded.',
    });
    return false;
  }
  return true;
}

async function ensureReadAccess(req, res, asset) {
  const allowed = await canReadAsset(req, asset);
  if (!allowed) {
    res.status(403).json({
      status: 'fail',
      code: 'FORBIDDEN',
      message: 'Access denied: You do not have access to this image.',
    });
    return false;
  }
  return true;
}

/** Filter fragment that limits a query to the current user's own uploads. */
async function ownerScopeFilter(req) {
  if (canManageAllMedia(req)) return {};
  const userId = req.user?._id || null;
  const ors = [{ uploadedBy: userId }, { ownerId: userId }];
  const role = getEffectiveRole(req);
  if (role === 'seller' && userId) {
    const refIds = await getSellerReferencedMediaIds(userId);
    const objectIds = refIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (objectIds.length > 0) ors.push({ _id: { $in: objectIds } });
  }
  return { $or: ors };
}

function toAbsolutePath(relativePath) {
  if (!relativePath) return null;
  const absPath = path.resolve(UPLOADS_ROOT, String(relativePath).replace(/\//g, path.sep));
  if (!absPath.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return absPath;
}

function toRelativePath(absPath) {
  return path.relative(UPLOADS_ROOT, absPath).split(path.sep).join('/');
}

function parseTags(value) {
  if (Array.isArray(value)) {
    return [...new Set(value.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean))].slice(0, 30);
  }
  if (typeof value === 'string') {
    return [
      ...new Set(
        value
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      ),
    ].slice(0, 30);
  }
  return [];
}

function extractMediaId(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  // Matches /api/media/<id>/file, /api/media/<id>/download, or bare object id.
  const match = raw.match(/\/api\/media\/([a-fA-F0-9]{24})(?:\/|$)/);
  if (match) return match[1];
  return mongoose.Types.ObjectId.isValid(raw) ? raw : null;
}

async function getSellerReferencedMediaIds(userId) {
  if (!userId) return [];
  const products = await Product.find({ sellerId: userId })
    .select('coverImage images variants.images')
    .lean();
  const ids = new Set();
  for (const p of products) {
    const values = [p.coverImage, ...(Array.isArray(p.images) ? p.images : [])];
    for (const v of Array.isArray(p.variants) ? p.variants : []) {
      values.push(...(Array.isArray(v.images) ? v.images : []));
    }
    for (const value of values) {
      const id = extractMediaId(value);
      if (id) ids.add(id);
    }
  }
  return Array.from(ids);
}

function serializeAsset(asset, req = null) {
  if (!asset) return null;
  const obj = asset.toObject ? asset.toObject() : asset;
  const canManage = req ? canManageAsset(req, obj) : true;
  return {
    _id: obj._id,
    originalName: obj.originalName,
    caption: obj.caption || '',
    tags: obj.tags || [],
    mimeType: obj.mimeType,
    size: obj.size || 0,
    source: obj.source || 'upload',
    isAIEnhanced: Boolean(obj.isAIEnhanced),
    enhancementQuery: obj.enhancementQuery || '',
    aiProvider: obj.aiProvider || '',
    aiModel: obj.aiModel || '',
    parent: obj.parent || null,
    uploadedBy: obj.uploadedBy && obj.uploadedBy.name
      ? { _id: obj.uploadedBy._id, name: obj.uploadedBy.name }
      : null,
    ownerId: obj.ownerId || null,
    canManage,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    url: `/api/media/${obj._id}/file`,
    downloadUrl: `/api/media/${obj._id}/download`,
  };
}

function sanitizeBaseName(name) {
  return String(name || 'image')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'image';
}

/* ------------------------------------------------------------------ */
/* GET /api/media                                                      */
/* ------------------------------------------------------------------ */

exports.getMediaAssets = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(60, parseInt(req.query.limit, 10) || ITEMS_PER_PAGE));
    const search = String(req.query.search || '').trim();
    const tag = String(req.query.tag || '').trim().toLowerCase();
    const source = String(req.query.source || '').trim();
    const enhanced = String(req.query.enhanced || '').trim();

    const view = String(req.query.scope || 'all').trim().toLowerCase();
    const scope = await ownerScopeFilter(req);
    const filter = { ...scope };
    // "my" = only assets uploaded by the current user.
    if (view === 'my' && req.user?._id) {
      const mine = { uploadedBy: req.user._id };
      if (filter.$or) {
        filter.$and = [...(filter.$and || []), { $or: filter.$or }, mine];
        delete filter.$or;
      } else {
        Object.assign(filter, mine);
      }
    }
    const summaryScope = { ...filter }; // scope for totals/cards (includes view, excludes search/tag/source)
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchOr = [{ caption: regex }, { tags: regex }, { originalName: regex }];
      if (filter.$or) {
        // Combine scope $or with search $or via $and.
        filter.$and = [...(filter.$and || []), { $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }
    if (tag) filter.tags = tag;
    if (source === 'upload' || source === 'ai') filter.source = source;
    if (enhanced === 'true') filter.isAIEnhanced = true;

    const [items, total, enhancedCount, storageAgg, tagAgg, scopeTotal] = await Promise.all([
      MediaAsset.find(filter)
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      MediaAsset.countDocuments(filter),
      MediaAsset.countDocuments({ ...summaryScope, isAIEnhanced: true }),
      MediaAsset.aggregate([{ $match: summaryScope }, { $group: { _id: null, bytes: { $sum: '$size' } } }]),
      MediaAsset.aggregate([
        { $match: summaryScope },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 40 },
      ]),
      MediaAsset.countDocuments(summaryScope),
    ]);

    return res.status(200).json({
      status: 'success',
      data: {
        items: items.map((asset) => serializeAsset(asset, req)),
        tags: tagAgg.map((t) => ({ tag: t._id, count: t.count })),
        summary: {
          total: scopeTotal,
          filtered: total,
          enhanced: enhancedCount,
          storageBytes: storageAgg[0]?.bytes || 0,
        },
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('[Get Media Assets Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to load media gallery.',
    });
  }
};

/* ------------------------------------------------------------------ */
/* POST /api/media (multi-file upload)                                 */
/* ------------------------------------------------------------------ */

exports.uploadMediaAssets = async (req, res) => {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'Select at least one image to upload.',
      });
    }
    if (files.length > MAX_UPLOAD_FILES) {
      return res.status(400).json({
        status: 'fail',
        message: `You can upload a maximum of ${MAX_UPLOAD_FILES} images at a time.`,
      });
    }

    // Optional per-file metadata: [{ caption, tags }] in the same order as files.
    let meta = [];
    if (req.body?.meta) {
      try {
        const parsed = typeof req.body.meta === 'string' ? JSON.parse(req.body.meta) : req.body.meta;
        if (Array.isArray(parsed)) meta = parsed;
      } catch (parseError) {
        meta = [];
      }
    }

    const defaultCaption = String(req.body?.caption || '').trim();
    const defaultTags = parseTags(req.body?.tags);
    // Admin/manager may upload on behalf of a seller so the seller can see (not manage) the asset.
    let ownerId = null;
    const requestedOwnerId = String(req.body?.ownerId || '').trim();
    if (requestedOwnerId && mongoose.Types.ObjectId.isValid(requestedOwnerId)) {
      if (canManageAllMedia(req)) {
        ownerId = requestedOwnerId;
      } else if (String(req.user?._id) === requestedOwnerId) {
        ownerId = requestedOwnerId;
      }
    }

    const created = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const fileMeta = meta[index] || {};
      const caption = String(fileMeta.caption ?? defaultCaption ?? '').trim().slice(0, 500);
      const tags = fileMeta.tags !== undefined ? parseTags(fileMeta.tags) : defaultTags;

      const asset = await MediaAsset.create({
        originalName: file.originalname || file.filename,
        storedName: file.filename,
        filePath: toRelativePath(file.path),
        mimeType: file.mimetype || 'image/jpeg',
        size: file.size || 0,
        caption,
        tags,
        uploadedBy: req.user?._id || null,
        ownerId,
        source: 'upload',
      });

      created.push(serializeAsset(asset, req));
    }

    return res.status(201).json({
      status: 'success',
      message: `${created.length} image${created.length > 1 ? 's' : ''} uploaded successfully.`,
      data: created,
    });
  } catch (error) {
    console.error('[Upload Media Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to upload images.',
    });
  }
};

/* ------------------------------------------------------------------ */
/* GET /api/media/:id                                                  */
/* ------------------------------------------------------------------ */

exports.getMediaAsset = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id).populate('uploadedBy', 'name');
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!(await ensureReadAccess(req, res, asset))) return;

    return res.status(200).json({ status: 'success', data: serializeAsset(asset, req) });
  } catch (error) {
    console.error('[Get Media Asset Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load media asset.' });
  }
};

/* ------------------------------------------------------------------ */
/* PATCH /api/media/:id (caption & tags)                               */
/* ------------------------------------------------------------------ */

exports.updateMediaAsset = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id).populate('uploadedBy', 'name');
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!ensureManageAccess(req, res, asset)) return;

    if (req.body?.caption !== undefined) {
      asset.caption = String(req.body.caption || '').trim().slice(0, 500);
    }
    if (req.body?.tags !== undefined) {
      asset.tags = parseTags(req.body.tags);
    }

    await asset.save();
    const populated = await asset.populate('uploadedBy', 'name');

    return res.status(200).json({
      status: 'success',
      message: 'Media details updated.',
      data: serializeAsset(populated, req),
    });
  } catch (error) {
    console.error('[Update Media Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update media asset.' });
  }
};

/* ------------------------------------------------------------------ */
/* DELETE /api/media/:id                                               */
/* ------------------------------------------------------------------ */

exports.deleteMediaAsset = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!ensureManageAccess(req, res, asset)) return;

    const absPath = toAbsolutePath(asset.filePath);
    if (absPath && fs.existsSync(absPath)) {
      try {
        fs.unlinkSync(absPath);
      } catch (unlinkError) {
        console.warn('[Delete Media] Could not remove file:', unlinkError.message);
      }
    }

    // Detach any AI copies so they remain valid standalone assets.
    await MediaAsset.updateMany({ parent: asset._id }, { $set: { parent: null } });
    await asset.deleteOne();

    return res.status(200).json({
      status: 'success',
      message: 'Image deleted from the gallery.',
    });
  } catch (error) {
    console.error('[Delete Media Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete media asset.' });
  }
};

/* ------------------------------------------------------------------ */
/* GET /api/media/:id/file  (inline view)                              */
/* ------------------------------------------------------------------ */

exports.viewMediaFile = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id).select('filePath mimeType uploadedBy ownerId');
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!(await ensureReadAccess(req, res, asset))) return;

    const absPath = toAbsolutePath(asset.filePath);
    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({ status: 'fail', message: 'Image file is missing on the server.' });
    }

    res.setHeader('Content-Type', asset.mimeType || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.sendFile(absPath);
  } catch (error) {
    console.error('[View Media File Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load image.' });
  }
};

/* ------------------------------------------------------------------ */
/* GET /api/media/:id/download                                         */
/* ------------------------------------------------------------------ */

exports.downloadMediaAsset = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id).select('filePath originalName uploadedBy ownerId');
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!(await ensureReadAccess(req, res, asset))) return;

    const absPath = toAbsolutePath(asset.filePath);
    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({ status: 'fail', message: 'Image file is missing on the server.' });
    }

    const downloadName = asset.originalName || path.basename(absPath);
    return res.download(absPath, downloadName);
  } catch (error) {
    console.error('[Download Media Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to download image.' });
  }
};

/* ------------------------------------------------------------------ */
/* POST /api/media/:id/enhance                                         */
/* ------------------------------------------------------------------ */

exports.enhanceMediaAsset = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid media id.' });
    }

    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ status: 'fail', message: 'Media asset not found.' });
    }
    if (!ensureManageAccess(req, res, asset)) return;

    const query = String(req.body?.query || '').trim();
    if (!query) {
      return res.status(400).json({
        status: 'fail',
        message: 'Enter an enhancement instruction before enhancing.',
      });
    }
    if (query.length > 1000) {
      return res.status(400).json({
        status: 'fail',
        message: 'Enhancement instruction must be 1000 characters or fewer.',
      });
    }

    const saveAsCopy = req.body?.saveAsCopy === true || req.body?.saveAsCopy === 'true';

    const absSourcePath = toAbsolutePath(asset.filePath);
    if (!absSourcePath || !fs.existsSync(absSourcePath)) {
      return res.status(404).json({ status: 'fail', message: 'Image file is missing on the server.' });
    }

    const aiConfigDoc = await AIConfig.findOne({ key: 'default' });
    const imageConfig = aiConfigDoc?.image?.toObject ? aiConfigDoc.image.toObject() : aiConfigDoc?.image;

    if (!imageConfig || !imageConfig.enabled) {
      return res.status(400).json({
        status: 'fail',
        code: 'AI_NOT_CONFIGURED',
        message: 'Image AI is disabled. Enable and configure it in AI Configuration → Image AI.',
      });
    }
    if (!imageConfig.apiKey) {
      return res.status(400).json({
        status: 'fail',
        code: 'AI_NOT_CONFIGURED',
        message: 'Image AI API key is missing. Add it in AI Configuration → Image AI.',
      });
    }

    const sourceBuffer = fs.readFileSync(absSourcePath);

    let result;
    try {
      result = await enhanceImage({
        fileBuffer: sourceBuffer,
        mimeType: asset.mimeType,
        prompt: query,
        config: imageConfig,
      });
    } catch (aiError) {
      return res.status(502).json({
        status: 'fail',
        code: 'AI_PROVIDER_ERROR',
        message: aiError.message || 'The image AI provider failed to enhance this image.',
      });
    }

    const outExt = extensionForMime(result.mimeType);
    const sourceDir = path.dirname(absSourcePath);
    const outName = `media-ai-${Date.now()}-${Math.round(Math.random() * 1e9)}${outExt}`;
    const outAbsPath = path.join(sourceDir, outName);
    fs.writeFileSync(outAbsPath, result.buffer);

    const outRelative = toRelativePath(outAbsPath);

    if (saveAsCopy) {
      const copy = await MediaAsset.create({
        originalName: `${sanitizeBaseName(asset.originalName)}-ai${outExt}`,
        storedName: outName,
        filePath: outRelative,
        mimeType: result.mimeType,
        size: result.buffer.length,
        caption: asset.caption ? `${asset.caption} (AI enhanced)` : 'AI enhanced image',
        tags: [...new Set([...(asset.tags || []), 'ai-enhanced'])],
        uploadedBy: req.user?._id || null,
        ownerId: asset.ownerId || null,
        source: 'ai',
        isAIEnhanced: true,
        enhancementQuery: query,
        aiProvider: result.provider,
        aiModel: result.model,
        parent: asset._id,
      });

      const populated = await copy.populate('uploadedBy', 'name');
      return res.status(201).json({
        status: 'success',
        mode: 'copy',
        message: 'AI enhanced copy created.',
        data: serializeAsset(populated, req),
      });
    }

    // Keep the same asset but swap the file content.
    const previousAbsPath = absSourcePath;
    asset.storedName = outName;
    asset.filePath = outRelative;
    asset.mimeType = result.mimeType;
    asset.size = result.buffer.length;
    asset.isAIEnhanced = true;
    asset.enhancementQuery = query;
    asset.aiProvider = result.provider;
    asset.aiModel = result.model;
    await asset.save();

    if (previousAbsPath !== outAbsPath && fs.existsSync(previousAbsPath)) {
      try {
        fs.unlinkSync(previousAbsPath);
      } catch (unlinkError) {
        console.warn('[Enhance Media] Could not remove previous file:', unlinkError.message);
      }
    }

    const populated = await asset.populate('uploadedBy', 'name');
    return res.status(200).json({
      status: 'success',
      mode: 'replace',
      message: 'Image enhanced with AI.',
      data: serializeAsset(populated, req),
    });
  } catch (error) {
    console.error('[Enhance Media Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to enhance image with AI.',
    });
  }
};
