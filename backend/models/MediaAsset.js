const mongoose = require('mongoose');

/**
 * Media Gallery Asset
 * Stores metadata for every uploaded / AI-enhanced image in the admin media gallery.
 * The binary file itself lives on disk under backend/uploads/media-gallery/<yyyy-mm>/.
 */
const MediaAssetSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, trim: true },
    storedName: { type: String, required: true, trim: true },
    // Relative to backend/uploads (always forward slashes, e.g. media-gallery/2026-12/xyz.jpg)
    filePath: { type: String, required: true, trim: true },
    mimeType: { type: String, default: 'image/jpeg', trim: true },
    size: { type: Number, default: 0 },

    caption: { type: String, default: '', trim: true, maxlength: 500 },
    tags: {
      type: [String],
      default: [],
      set: (tags) => {
        if (!Array.isArray(tags)) return [];
        const cleaned = tags
          .map((t) => String(t || '').trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 30);
        return [...new Set(cleaned)];
      },
    },

    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // When an admin uploads on behalf of a seller, ownerId links the asset to that seller
    // so the seller can see (but not manage) it in their gallery.
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // 'upload' = original file, 'ai' = AI generated / enhanced copy
    source: { type: String, enum: ['upload', 'ai'], default: 'upload' },
    isAIEnhanced: { type: Boolean, default: false },
    enhancementQuery: { type: String, default: '', trim: true, maxlength: 1000 },
    aiProvider: { type: String, default: '', trim: true },
    aiModel: { type: String, default: '', trim: true },

    // Parent asset when this is an AI-generated copy
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
  },
  {
    timestamps: true,
    collection: 'mediaassets',
  }
);

MediaAssetSchema.index({ createdAt: -1 });
MediaAssetSchema.index({ tags: 1 });
MediaAssetSchema.index({ source: 1 });
MediaAssetSchema.index({ isAIEnhanced: 1 });
// Owner-scoped gallery queries (manager sees all, users only their uploads)
MediaAssetSchema.index({ uploadedBy: 1, createdAt: -1 });
MediaAssetSchema.index({ ownerId: 1, createdAt: -1 });

MediaAssetSchema.virtual('url').get(function () {
  return `/api/media/${this._id}/file`;
});

module.exports = mongoose.model('MediaAsset', MediaAssetSchema);
