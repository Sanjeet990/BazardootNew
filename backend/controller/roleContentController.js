const path = require('path');
const fs = require('fs');
const Role = require('../models/Role');
const { UPLOADS_ROOT } = require('../middleware/uploadMiddleware');

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('[Role Video Cleanup Warning]:', err.message);
  }
}

function removeUploadedVideoFile(relPath) {
  if (!relPath) return;
  const absPath = path.resolve(UPLOADS_ROOT, relPath);
  if (absPath.startsWith(UPLOADS_ROOT + path.sep)) {
    safeUnlink(absPath);
  }
}

/**
 * Extract a standard 11-char YouTube video ID from common YouTube URLs.
 * Supports youtube.com/watch?v=, youtu.be/, youtube.com/embed/, youtube.com/shorts/
 */
function extractYouTubeId(rawUrl) {
  const urlStr = String(rawUrl || '').trim();
  if (!urlStr) return null;

  try {
    const parsed = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
        const id = segments[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch (_err) {
    return null;
  }

  return null;
}

function pickRoleSummary(role) {
  return {
    _id: role._id,
    name: role.name,
    displayName: role.displayName,
    description: role.description,
    department: role.department,
    level: role.level,
  };
}

// ============================================================================
// ROLE FAQS CONTROLLERS
// ============================================================================

/**
 * GET /api/roles/:id/faqs
 */
async function getRoleFaqs(req, res) {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || 'all').toLowerCase();

    let faqs = [...(role.faqs || [])].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    if (status === 'active') {
      faqs = faqs.filter((f) => f.isActive !== false);
    } else if (status === 'inactive') {
      faqs = faqs.filter((f) => f.isActive === false);
    }

    if (search) {
      faqs = faqs.filter(
        (f) =>
          f.question.toLowerCase().includes(search) ||
          f.answer.toLowerCase().includes(search)
      );
    }

    return res.status(200).json({
      status: 'success',
      data: {
        role: pickRoleSummary(role),
        faqs,
        totalAll: (role.faqs || []).length,
        totalActive: (role.faqs || []).filter((f) => f.isActive !== false).length,
      },
    });
  } catch (error) {
    console.error('[Get Role FAQs Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch role FAQs',
    });
  }
}

/**
 * POST /api/roles/:id/faqs
 */
async function addRoleFaq(req, res) {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const question = String(req.body.question || '').trim();
    const answer = String(req.body.answer || '').trim();
    const isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : true;

    if (!question || !answer) {
      return res.status(400).json({
        status: 'fail',
        message: 'Both FAQ question and answer are required',
      });
    }

    if (!Array.isArray(role.faqs)) role.faqs = [];
    role.faqs.push({
      question,
      answer,
      isActive,
      createdBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    });

    await role.save();
    const createdFaq = role.faqs[role.faqs.length - 1];

    return res.status(201).json({
      status: 'success',
      message: `FAQ added for ${role.displayName}`,
      data: { faq: createdFaq },
    });
  } catch (error) {
    console.error('[Add Role FAQ Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to add FAQ',
    });
  }
}

/**
 * PUT /api/roles/:id/faqs/:faqId
 */
async function updateRoleFaq(req, res) {
  try {
    const { id, faqId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const faq = (role.faqs || []).id(faqId);
    if (!faq) {
      return res.status(404).json({ status: 'fail', message: 'FAQ not found' });
    }

    const question = String(req.body.question || '').trim();
    const answer = String(req.body.answer || '').trim();
    if (!question || !answer) {
      return res.status(400).json({
        status: 'fail',
        message: 'Both FAQ question and answer are required',
      });
    }

    faq.question = question;
    faq.answer = answer;
    if (typeof req.body.isActive === 'boolean') {
      faq.isActive = req.body.isActive;
    }
    faq.updatedBy = req.user?._id || null;

    await role.save();

    return res.status(200).json({
      status: 'success',
      message: 'FAQ updated successfully',
      data: { faq },
    });
  } catch (error) {
    console.error('[Update Role FAQ Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update FAQ',
    });
  }
}

/**
 * PATCH /api/roles/:id/faqs/:faqId/toggle
 */
async function toggleRoleFaqStatus(req, res) {
  try {
    const { id, faqId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const faq = (role.faqs || []).id(faqId);
    if (!faq) {
      return res.status(404).json({ status: 'fail', message: 'FAQ not found' });
    }

    faq.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !faq.isActive;
    faq.updatedBy = req.user?._id || null;
    await role.save();

    return res.status(200).json({
      status: 'success',
      message: faq.isActive ? 'FAQ enabled' : 'FAQ disabled',
      data: { faq },
    });
  } catch (error) {
    console.error('[Toggle Role FAQ Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to toggle FAQ status',
    });
  }
}

/**
 * DELETE /api/roles/:id/faqs/:faqId
 */
async function deleteRoleFaq(req, res) {
  try {
    const { id, faqId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const faq = (role.faqs || []).id(faqId);
    if (!faq) {
      return res.status(404).json({ status: 'fail', message: 'FAQ not found' });
    }

    faq.deleteOne();
    await role.save();

    return res.status(200).json({
      status: 'success',
      message: 'FAQ deleted successfully',
      data: { id: faqId },
    });
  } catch (error) {
    console.error('[Delete Role FAQ Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete FAQ',
    });
  }
}

// ============================================================================
// ROLE VIDEOS CONTROLLERS (YouTube Link or Direct Upload)
// ============================================================================

/**
 * GET /api/roles/:id/videos
 */
async function getRoleVideos(req, res) {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || 'all').toLowerCase();
    const source = String(req.query.source || 'all').toLowerCase();

    let videos = [...(role.videos || [])].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    if (status === 'active') {
      videos = videos.filter((v) => v.isActive !== false);
    } else if (status === 'inactive') {
      videos = videos.filter((v) => v.isActive === false);
    }

    if (source === 'youtube' || source === 'upload') {
      videos = videos.filter((v) => v.sourceType === source);
    }

    if (search) {
      videos = videos.filter(
        (v) =>
          v.title.toLowerCase().includes(search) ||
          (v.description || '').toLowerCase().includes(search)
      );
    }

    return res.status(200).json({
      status: 'success',
      data: {
        role: pickRoleSummary(role),
        videos,
        totalAll: (role.videos || []).length,
        totalActive: (role.videos || []).filter((v) => v.isActive !== false).length,
      },
    });
  } catch (error) {
    console.error('[Get Role Videos Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch role videos',
    });
  }
}

/**
 * POST /api/roles/:id/videos
 */
async function addRoleVideo(req, res) {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const sourceType = String(req.body.sourceType || '').trim().toLowerCase();
    const isActive =
      req.body.isActive === undefined
        ? true
        : req.body.isActive === true || req.body.isActive === 'true';

    if (!title) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(400).json({ status: 'fail', message: 'Video title is required' });
    }

    if (!['youtube', 'upload'].includes(sourceType)) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(400).json({
        status: 'fail',
        message: 'Video sourceType must be either "youtube" or "upload"',
      });
    }

    let videoPayload;
    if (sourceType === 'youtube') {
      if (req.file?.path) safeUnlink(req.file.path);
      const youtubeUrl = String(req.body.youtubeUrl || '').trim();
      const youtubeVideoId = extractYouTubeId(youtubeUrl);
      if (!youtubeVideoId) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please provide a valid YouTube video URL',
        });
      }
      videoPayload = {
        title,
        description,
        sourceType: 'youtube',
        youtubeUrl,
        youtubeVideoId,
        isActive,
        createdBy: req.user?._id || null,
        updatedBy: req.user?._id || null,
      };
    } else {
      if (!req.file) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please attach a video file to upload',
        });
      }
      const relativePath = path.relative(UPLOADS_ROOT, req.file.path).replace(/\\/g, '/');
      videoPayload = {
        title,
        description,
        sourceType: 'upload',
        fileName: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        filePath: relativePath,
        isActive,
        createdBy: req.user?._id || null,
        updatedBy: req.user?._id || null,
      };
    }

    if (!Array.isArray(role.videos)) role.videos = [];
    role.videos.push(videoPayload);
    await role.save();

    const createdVideo = role.videos[role.videos.length - 1];
    return res.status(201).json({
      status: 'success',
      message: `Video added for ${role.displayName}`,
      data: { video: createdVideo },
    });
  } catch (error) {
    if (req.file?.path) safeUnlink(req.file.path);
    console.error('[Add Role Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to add video',
    });
  }
}

/**
 * PUT /api/roles/:id/videos/:videoId
 */
async function updateRoleVideo(req, res) {
  try {
    const { id, videoId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const video = (role.videos || []).id(videoId);
    if (!video) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(404).json({ status: 'fail', message: 'Video not found' });
    }

    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const sourceType = String(req.body.sourceType || video.sourceType).trim().toLowerCase();

    if (!title) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(400).json({ status: 'fail', message: 'Video title is required' });
    }
    if (!['youtube', 'upload'].includes(sourceType)) {
      if (req.file?.path) safeUnlink(req.file.path);
      return res.status(400).json({
        status: 'fail',
        message: 'Video sourceType must be either "youtube" or "upload"',
      });
    }

    if (sourceType === 'youtube') {
      if (req.file?.path) safeUnlink(req.file.path);
      const youtubeUrl = String(req.body.youtubeUrl || '').trim();
      const youtubeVideoId = extractYouTubeId(youtubeUrl);
      if (!youtubeVideoId) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please provide a valid YouTube video URL',
        });
      }

      if (video.sourceType === 'upload' && video.filePath) {
        removeUploadedVideoFile(video.filePath);
      }

      video.sourceType = 'youtube';
      video.youtubeUrl = youtubeUrl;
      video.youtubeVideoId = youtubeVideoId;
      video.fileName = '';
      video.originalName = '';
      video.mimeType = '';
      video.size = 0;
      video.filePath = '';
    } else {
      if (req.file) {
        if (video.filePath) {
          removeUploadedVideoFile(video.filePath);
        }
        video.fileName = req.file.filename;
        video.originalName = req.file.originalname;
        video.mimeType = req.file.mimetype;
        video.size = req.file.size;
        video.filePath = path.relative(UPLOADS_ROOT, req.file.path).replace(/\\/g, '/');
      } else if (!video.filePath) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please attach a video file to upload',
        });
      }

      video.sourceType = 'upload';
      video.youtubeUrl = '';
      video.youtubeVideoId = '';
    }

    video.title = title;
    video.description = description;
    if (req.body.isActive !== undefined) {
      video.isActive = req.body.isActive === true || req.body.isActive === 'true';
    }
    video.updatedBy = req.user?._id || null;

    await role.save();

    return res.status(200).json({
      status: 'success',
      message: 'Video updated successfully',
      data: { video },
    });
  } catch (error) {
    if (req.file?.path) safeUnlink(req.file.path);
    console.error('[Update Role Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update video',
    });
  }
}

/**
 * PATCH /api/roles/:id/videos/:videoId/toggle
 */
async function toggleRoleVideoStatus(req, res) {
  try {
    const { id, videoId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const video = (role.videos || []).id(videoId);
    if (!video) {
      return res.status(404).json({ status: 'fail', message: 'Video not found' });
    }

    video.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !video.isActive;
    video.updatedBy = req.user?._id || null;
    await role.save();

    return res.status(200).json({
      status: 'success',
      message: video.isActive ? 'Video enabled' : 'Video disabled',
      data: { video },
    });
  } catch (error) {
    console.error('[Toggle Role Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to toggle video status',
    });
  }
}

/**
 * DELETE /api/roles/:id/videos/:videoId
 */
async function deleteRoleVideo(req, res) {
  try {
    const { id, videoId } = req.params;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const video = (role.videos || []).id(videoId);
    if (!video) {
      return res.status(404).json({ status: 'fail', message: 'Video not found' });
    }

    if (video.sourceType === 'upload' && video.filePath) {
      removeUploadedVideoFile(video.filePath);
    }

    video.deleteOne();
    await role.save();

    return res.status(200).json({
      status: 'success',
      message: 'Video deleted successfully',
      data: { id: videoId },
    });
  } catch (error) {
    console.error('[Delete Role Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete video',
    });
  }
}

/**
 * GET /api/roles/:id/videos/:videoId/stream
 */
async function streamRoleVideo(req, res) {
  try {
    const { id, videoId } = req.params;
    const role = await Role.findById(id).select('videos');
    if (!role) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    const video = (role.videos || []).id(videoId);
    if (!video || video.sourceType !== 'upload' || !video.filePath) {
      return res.status(404).json({
        status: 'fail',
        message: 'Uploaded video file not found',
      });
    }

    const absPath = path.resolve(UPLOADS_ROOT, video.filePath);
    if (!absPath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(absPath)) {
      return res.status(404).json({
        status: 'fail',
        message: 'Video file is missing on server',
      });
    }

    res.setHeader('Content-Type', video.mimeType || 'video/mp4');
    return res.sendFile(absPath);
  } catch (error) {
    console.error('[Stream Role Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to stream video',
    });
  }
}

// ============================================================================
// AUTHENTICATED USER SUPPORT CONTROLLERS (Aggregated by User Roles)
// ============================================================================

/**
 * Determine which role names apply to the logged-in user's Support view.
 * - If operating under 'customer' active role, scope to ['customer'].
 * - In management dashboard, aggregate across all management/operations roles held by the user.
 */
function resolveUserSupportRoleNames(req) {
  const userRoles = Array.isArray(req.user?.roles) ? req.user.roles : ['customer'];
  const clientActiveRole = String(req.headers['x-active-role'] || '').trim();

  if (clientActiveRole === 'customer' && userRoles.includes('customer')) {
    return ['customer'];
  }

  const mgmtRoles = userRoles.filter((r) => r !== 'customer');
  return mgmtRoles.length > 0 ? mgmtRoles : ['customer'];
}

/**
 * GET /api/roles/support/faqs
 * Returns only ENABLED FAQs aggregated across the logged-in user's role(s).
 */
async function getMySupportFaqs(req, res) {
  try {
    const targetRoleNames = resolveUserSupportRoleNames(req);
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();

    const roleDocs = await Role.find({
      name: { $in: targetRoleNames },
      isActive: true,
    })
      .select('name displayName level faqs')
      .sort({ level: -1 })
      .lean();

    const rolesSummary = roleDocs.map((r) => ({
      _id: r._id,
      name: r.name,
      displayName: r.displayName,
      count: (r.faqs || []).filter((f) => f.isActive !== false).length,
    }));

    let aggregatedFaqs = [];
    for (const r of roleDocs) {
      if (roleFilter !== 'all' && r.name.toLowerCase() !== roleFilter) continue;
      const enabledFaqs = (r.faqs || []).filter((f) => f.isActive !== false);
      for (const f of enabledFaqs) {
        aggregatedFaqs.push({
          _id: f._id,
          question: f.question,
          answer: f.answer,
          createdAt: f.createdAt,
          updatedAt: f.updatedAt,
          roleId: r._id,
          roleName: r.name,
          roleDisplayName: r.displayName,
        });
      }
    }

    if (search) {
      aggregatedFaqs = aggregatedFaqs.filter(
        (f) =>
          f.question.toLowerCase().includes(search) ||
          f.answer.toLowerCase().includes(search) ||
          f.roleDisplayName.toLowerCase().includes(search)
      );
    }

    return res.status(200).json({
      status: 'success',
      data: {
        roles: rolesSummary,
        faqs: aggregatedFaqs,
      },
    });
  } catch (error) {
    console.error('[Get Support FAQs Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to load support FAQs',
    });
  }
}

/**
 * GET /api/roles/support/videos
 * Returns only ENABLED Videos aggregated across the logged-in user's role(s).
 */
async function getMySupportVideos(req, res) {
  try {
    const targetRoleNames = resolveUserSupportRoleNames(req);
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();
    const sourceFilter = String(req.query.source || 'all').trim().toLowerCase();

    const roleDocs = await Role.find({
      name: { $in: targetRoleNames },
      isActive: true,
    })
      .select('name displayName level videos')
      .sort({ level: -1 })
      .lean();

    const rolesSummary = roleDocs.map((r) => ({
      _id: r._id,
      name: r.name,
      displayName: r.displayName,
      count: (r.videos || []).filter((v) => v.isActive !== false).length,
    }));

    let aggregatedVideos = [];
    for (const r of roleDocs) {
      if (roleFilter !== 'all' && r.name.toLowerCase() !== roleFilter) continue;
      const enabledVideos = (r.videos || []).filter((v) => v.isActive !== false);
      for (const v of enabledVideos) {
        if (
          (sourceFilter === 'youtube' || sourceFilter === 'upload') &&
          v.sourceType !== sourceFilter
        ) {
          continue;
        }
        aggregatedVideos.push({
          _id: v._id,
          title: v.title,
          description: v.description || '',
          sourceType: v.sourceType,
          youtubeUrl: v.youtubeUrl || '',
          youtubeVideoId: v.youtubeVideoId || '',
          originalName: v.originalName || '',
          mimeType: v.mimeType || '',
          size: v.size || 0,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
          roleId: r._id,
          roleName: r.name,
          roleDisplayName: r.displayName,
        });
      }
    }

    if (search) {
      aggregatedVideos = aggregatedVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(search) ||
          (v.description || '').toLowerCase().includes(search) ||
          v.roleDisplayName.toLowerCase().includes(search)
      );
    }

    return res.status(200).json({
      status: 'success',
      data: {
        roles: rolesSummary,
        videos: aggregatedVideos,
      },
    });
  } catch (error) {
    console.error('[Get Support Videos Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to load support videos',
    });
  }
}

/**
 * GET /api/roles/support/videos/:roleId/:videoId/stream
 * Streams an ENABLED direct-upload video if the user holds the role.
 */
async function streamMySupportVideo(req, res) {
  try {
    const { roleId, videoId } = req.params;
    const targetRoleNames = resolveUserSupportRoleNames(req);

    const role = await Role.findById(roleId).select('name isActive videos');
    if (!role || role.isActive === false) {
      return res.status(404).json({ status: 'fail', message: 'Role not found' });
    }

    if (!targetRoleNames.includes(role.name)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You do not hold the role for this support video',
      });
    }

    const video = (role.videos || []).id(videoId);
    if (!video || video.isActive === false || video.sourceType !== 'upload' || !video.filePath) {
      return res.status(404).json({
        status: 'fail',
        message: 'Support video not available',
      });
    }

    const absPath = path.resolve(UPLOADS_ROOT, video.filePath);
    if (!absPath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(absPath)) {
      return res.status(404).json({
        status: 'fail',
        message: 'Video file is missing on server',
      });
    }

    res.setHeader('Content-Type', video.mimeType || 'video/mp4');
    return res.sendFile(absPath);
  } catch (error) {
    console.error('[Stream Support Video Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to stream support video',
    });
  }
}

module.exports = {
  getRoleFaqs,
  addRoleFaq,
  updateRoleFaq,
  toggleRoleFaqStatus,
  deleteRoleFaq,
  getRoleVideos,
  addRoleVideo,
  updateRoleVideo,
  toggleRoleVideoStatus,
  deleteRoleVideo,
  streamRoleVideo,
  getMySupportFaqs,
  getMySupportVideos,
  streamMySupportVideo,
};
