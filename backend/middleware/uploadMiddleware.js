const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');
const USER_DOCS_ROOT = path.join(UPLOADS_ROOT, 'user-documents');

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
    cb(null, `${rawCode}-${Date.now()}${safeExt}`);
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

module.exports = {
  UPLOADS_ROOT,
  USER_DOCS_ROOT,
  uploadUserDocumentMiddleware,
};
