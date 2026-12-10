const mongoose = require('mongoose');

/**
 * AI Configuration (singleton document, key = 'default')
 *
 * Two independent integrations:
 *  - image: provider driven config used by "Enhance with AI" in the media gallery.
 *           Supports Google Gemini (generativelanguage) and OpenAI-compatible
 *           /images/edits endpoints.
 *  - text:  generic OpenAI-compatible chat/text API config (base url, request
 *           headers, model list) available to any AI assisted feature.
 */
const HeaderSchema = new mongoose.Schema(
  {
    key: { type: String, default: '', trim: true },
    value: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const AIConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default', trim: true },

    image: {
      enabled: { type: Boolean, default: false },
      provider: {
        type: String,
        enum: ['gemini', 'openai'],
        default: 'gemini',
      },
      apiKey: { type: String, default: '', trim: true },
      baseUrl: { type: String, default: 'https://generativelanguage.googleapis.com/v1beta', trim: true },
      model: { type: String, default: 'gemini-2.5-flash-image', trim: true },
      requestHeaders: { type: [HeaderSchema], default: [] },
      timeoutMs: { type: Number, default: 120000, min: 5000, max: 300000 },
      defaultPrompt: {
        type: String,
        default: 'Enhance this product photograph. Keep the subject identical, improve lighting, sharpness, colour balance and background clarity.',
        trim: true,
        maxlength: 2000,
      },
      updatedAt: { type: Date, default: null },
    },

    text: {
      enabled: { type: Boolean, default: false },
      provider: {
        type: String,
        enum: ['openai', 'ollama'],
        default: 'openai',
      },
      baseUrl: { type: String, default: 'https://api.openai.com/v1', trim: true },
      apiKey: { type: String, default: '', trim: true },
      models: { type: [String], default: [] },
      defaultModel: { type: String, default: '', trim: true },
      requestHeaders: { type: [HeaderSchema], default: [] },
      timeoutMs: { type: Number, default: 60000, min: 5000, max: 300000 },
      updatedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    collection: 'aiconfigs',
  }
);

module.exports = mongoose.model('AIConfig', AIConfigSchema);
