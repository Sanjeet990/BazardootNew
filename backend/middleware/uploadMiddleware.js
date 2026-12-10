const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');
const USER_DOCS_ROOT = path.join(UPLOADS_ROOT, 'user-documents');
const ROLE_VIDEOS_ROOT = path.join(UPLOADS_ROOT, 'role-videos');
const TICKET_PHOTOS_ROOT = path.join(UPLOADS_ROOT, 'ticket-photos');
const MEDIA_GALLERY_ROOT = path.join(UPLOADS_ROOT, 'media-gallery');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userId = String(req.params.id || '').trim();
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return cb(new Error('Invalid user ID for document upload'));
    }

    const userDir = path.join(USER_DOCS_ROOT, userId);
    try {
      fs.mkdirSync(userDir, { recursive: true });
      cb(null, userDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const rawCode = String(req.params.code || 'document')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, '_');
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^[.a-z0-9]+$/.test(ext) ? ext : '.bin';
    cb(null, `${rawCode}-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new Error('Unsupported file format. Only PDF, JPG, PNG, and WEBP files are allowed.')
    );
  }
  cb(null, true);
};

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
});

/**
 * Express middleware wrapper for single-file upload with clean JSON error responses
 */
function uploadUserDocumentMiddleware(req, res, next) {
  const singleUpload = uploader.single('file');
  singleUpload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          status: 'fail',
          message: 'File size exceeds the 10 MB limit.',
        });
      }
      return res.status(400).json({
        status: 'fail',
        message: err.message || 'File upload validation failed',
      });
    }
    next();
  });
}

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
  'video/x-matroska',
]);

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const roleId = String(req.params.id || '').trim();
    if (!mongoose.Types.ObjectId.isValid(roleId)) {
      return cb(new Error('Invalid role ID for video upload'));
    }

    const roleDir = path.join(ROLE_VIDEOS_ROOT, roleId);
    try {
      fs.mkdirSync(roleDir, { recursive: true });
      cb(null, roleDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.mp4';
    const safeExt = /^[.a-z0-9]+$/.test(ext) ? ext : '.mp4';
    cb(null, `role-video-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const videoFileFilter = (req, file, cb) => {
  if (!ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new Error('Unsupported video format. Only MP4, WEBM, OGG, MOV, and MKV files are allowed.')
    );
  }
  cb(null, true);
};

const videoUploader = multer({
  storage: videoStorage,
  fileFilter: videoFileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB
  },
});

/**
 * Express middleware wrapper for optional single-video upload (supports YouTube OR direct upload)
 */
function uploadRoleVideoMiddleware(req, res, next) {
  const singleUpload = videoUploader.single('video');
  singleUpload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          status: 'fail',
          message: 'Video file size exceeds the 100 MB limit.',
        });
      }
      return res.status(400).json({
        status: 'fail',
        message: err.message || 'Video upload validation failed',
      });
    }
    next();
  });
}

const ALLOWED_TICKET_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ticketPhotoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userId = req.user?._id ? String(req.user._id) : 'anonymous';
    const targetDir = path.join(TICKET_PHOTOS_ROOT, userId);
    try {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = /^[.a-z0-9]+$/.test(ext) ? ext : '.jpg';
    cb(null, `ticket-photo-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const ticketPhotoFilter = (req, file, cb) => {
  if (!ALLOWED_TICKET_PHOTO_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new Error('Unsupported image format. Only JPG, PNG, WEBP, and GIF photos are allowed.')
    );
  }
  cb(null, true);
};

const ticketPhotoUploader = multer({
  storage: ticketPhotoStorage,
  fileFilter: ticketPhotoFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per photo
    files: 5,
  },
});

/**
 * Express middleware wrapper for up to 5 ticket/comment photo uploads
 */
function uploadTicketPhotosMiddleware(req, res, next) {
  const multiUpload = ticketPhotoUploader.array('photos', 5);
  multiUpload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            status: 'fail',
            message: 'Each photo must be 10 MB or smaller.',
          });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            status: 'fail',
            message: 'You can attach up to 5 photos at a time.',
          });
        }
      }
      return res.status(400).json({
        status: 'fail',
        message: err.message || 'Photo upload validation failed',
      });
    }
    next();
  });
}

/* ------------------------------------------------------------------ */
/* Admin Media Gallery uploads                                        */
/* ------------------------------------------------------------------ */

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const MEDIA_EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

const mediaStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const now = new Date();
    const monthDir = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const targetDir = path.join(MEDIA_GALLERY_ROOT, monthDir);
    try {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext =
      MEDIA_EXTENSION_BY_MIME[file.mimetype] ||
      (path.extname(file.originalname || '').toLowerCase() || '.png');
    const safeExt = /^[.a-z0-9]+$/.test(ext) ? ext : '.png';
    cb(null, `media-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  },
});

const mediaFileFilter = (req, file, cb) => {
  if (!ALLOWED_MEDIA_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new Error('Unsupported file format. Only JPG, PNG, WEBP, GIF and AVIF images are allowed.')
    );
  }
  cb(null, true);
};

const mediaUploader = multer({
  storage: mediaStorage,
  fileFilter: mediaFileFilter,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB per image
    files: 20,
  },
});

/**
 * Express middleware wrapper for gallery uploads (1 to 20 images at once).
 * Field name: `files`.
 */
function uploadMediaFilesMiddleware(req, res, next) {
  const multiUpload = mediaUploader.array('files', 20);
  multiUpload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            status: 'fail',
            message: 'Each image must be 15 MB or smaller.',
          });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            status: 'fail',
            message: 'You can upload up to 20 images at a time.',
          });
        }
      }
      return res.status(400).json({
        status: 'fail',
        message: err.message || 'Image upload validation failed',
      });
    }
    next();
  });
}

module.exports = {
  UPLOADS_ROOT,
  USER_DOCS_ROOT,
  ROLE_VIDEOS_ROOT,
  TICKET_PHOTOS_ROOT,
  MEDIA_GALLERY_ROOT,
  uploadUserDocumentMiddleware,
  uploadRoleVideoMiddleware,
  uploadTicketPhotosMiddleware,
  uploadMediaFilesMiddleware,
};
