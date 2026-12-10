const AIConfig = require('../models/AIConfig');
const { testImageConnection, DEFAULT_MODELS } = require('../utils/imageAiService');
const { listTextModels } = require('../utils/textAiService');

const DEFAULT_IMAGE_BASE_URLS = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
};

const DEFAULT_TEXT_BASE_URLS = {
  openai: 'https://api.openai.com/v1',
  ollama: 'http://127.0.0.1:11434',
};

function isAdminUser(req) {
  return Boolean(req.user?.roles?.some((role) => role === 'super_admin' || role === 'admin'));
}

function ensureAdmin(req, res) {
  if (!isAdminUser(req)) {
    res.status(403).json({
      status: 'fail',
      code: 'FORBIDDEN',
      message: 'Access denied: AI configuration is restricted to administrators.',
    });
    return false;
  }
  return true;
}

function normalizeHeaderRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => ({
      key: String(row?.key || '').trim().slice(0, 120),
      value: String(row?.value || '').trim().slice(0, 2000),
    }))
    .filter((row) => row.key || row.value)
    .slice(0, 20);
}

function normalizeModelList(value) {
  const raw = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(raw.map((m) => String(m || '').trim()).filter(Boolean))].slice(0, 50);
}

function clampTimeout(value, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(5000, Math.min(300000, Math.round(num)));
}

function serializeImageSection(section) {
  const s = section?.toObject ? section.toObject() : section || {};
  return {
    enabled: Boolean(s.enabled),
    provider: s.provider || 'gemini',
    baseUrl: s.baseUrl || DEFAULT_IMAGE_BASE_URLS.gemini,
    model: s.model || DEFAULT_MODELS.gemini,
    requestHeaders: s.requestHeaders || [],
    timeoutMs: s.timeoutMs || 120000,
    defaultPrompt: s.defaultPrompt || '',
    hasApiKey: Boolean(s.apiKey),
    updatedAt: s.updatedAt || null,
  };
}

function serializeTextSection(section) {
  const s = section?.toObject ? section.toObject() : section || {};
  return {
    enabled: Boolean(s.enabled),
    provider: s.provider === 'ollama' ? 'ollama' : 'openai',
    baseUrl: s.baseUrl || DEFAULT_TEXT_BASE_URLS.openai,
    models: s.models || [],
    defaultModel: s.defaultModel || '',
    requestHeaders: s.requestHeaders || [],
    timeoutMs: s.timeoutMs || 60000,
    hasApiKey: Boolean(s.apiKey),
    updatedAt: s.updatedAt || null,
  };
}

async function getOrCreateConfig() {
  let config = await AIConfig.findOne({ key: 'default' });
  if (!config) {
    config = await AIConfig.create({ key: 'default' });
  }
  return config;
}

/* ------------------------------------------------------------------ */
/* GET /api/ai-config                                                  */
/* ------------------------------------------------------------------ */

exports.getAIConfig = async (req, res) => {
  try {
    if (!ensureAdmin(req, res)) return;
    const config = await getOrCreateConfig();

    return res.status(200).json({
      status: 'success',
      data: {
        image: serializeImageSection(config.image),
        text: serializeTextSection(config.text),
      },
    });
  } catch (error) {
    console.error('[Get AI Config Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load AI configuration.' });
  }
};

/* ------------------------------------------------------------------ */
/* PUT /api/ai-config/image                                            */
/* ------------------------------------------------------------------ */

exports.updateImageAIConfig = async (req, res) => {
  try {
    if (!ensureAdmin(req, res)) return;
    const config = await getOrCreateConfig();

    const body = req.body || {};
    const provider = body.provider === 'openai' ? 'openai' : 'gemini';

    const baseUrl = String(body.baseUrl || DEFAULT_IMAGE_BASE_URLS[provider]).trim();
    if (!/^https?:\/\//i.test(baseUrl)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Base URL must start with http:// or https://',
      });
    }

    const model = String(body.model || '').trim() || DEFAULT_MODELS[provider];

    config.image.provider = provider;
    config.image.baseUrl = baseUrl.replace(/\/+$/, '');
    config.image.model = model;
    config.image.enabled = Boolean(body.enabled);
    config.image.requestHeaders = normalizeHeaderRows(body.requestHeaders);
    config.image.timeoutMs = clampTimeout(body.timeoutMs, config.image.timeoutMs || 120000);
    if (body.defaultPrompt !== undefined) {
      config.image.defaultPrompt = String(body.defaultPrompt || '').trim().slice(0, 2000);
    }

    if (body.clearApiKey === true) {
      config.image.apiKey = '';
    } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      config.image.apiKey = body.apiKey.trim();
    }

    config.image.updatedAt = new Date();
    await config.save();

    return res.status(200).json({
      status: 'success',
      message: 'Image AI configuration saved.',
      data: { image: serializeImageSection(config.image) },
    });
  } catch (error) {
    console.error('[Update Image AI Config Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to save Image AI configuration.' });
  }
};

/* ------------------------------------------------------------------ */
/* PUT /api/ai-config/text                                             */
/* ------------------------------------------------------------------ */

exports.updateTextAIConfig = async (req, res) => {
  try {
    if (!ensureAdmin(req, res)) return;
    const config = await getOrCreateConfig();

    const body = req.body || {};
    const provider = body.provider === 'ollama' ? 'ollama' : 'openai';
    const baseUrl = String(body.baseUrl || DEFAULT_TEXT_BASE_URLS[provider]).trim();
    if (!/^https?:\/\//i.test(baseUrl)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Base URL must start with http:// or https://',
      });
    }

    const models = normalizeModelList(body.models);
    let defaultModel = String(body.defaultModel || '').trim();
    if (defaultModel && !models.includes(defaultModel)) {
      models.unshift(defaultModel);
    }
    if (!defaultModel) defaultModel = models[0] || '';

    config.text.provider = provider;
    config.text.baseUrl = baseUrl.replace(/\/+$/, '');
    config.text.models = models.slice(0, 50);
    config.text.defaultModel = defaultModel;
    config.text.enabled = Boolean(body.enabled);
    config.text.requestHeaders = normalizeHeaderRows(body.requestHeaders);
    config.text.timeoutMs = clampTimeout(body.timeoutMs, config.text.timeoutMs || 60000);

    if (body.clearApiKey === true) {
      config.text.apiKey = '';
    } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      config.text.apiKey = body.apiKey.trim();
    }

    config.text.updatedAt = new Date();
    await config.save();

    return res.status(200).json({
      status: 'success',
      message: 'Text AI configuration saved.',
      data: { text: serializeTextSection(config.text) },
    });
  } catch (error) {
    console.error('[Update Text AI Config Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to save Text AI configuration.' });
  }
};

/* ------------------------------------------------------------------ */
/* POST /api/ai-config/test/image                                      */
/* ------------------------------------------------------------------ */

exports.testImageAIConfig = async (req, res) => {
  try {
    if (!ensureAdmin(req, res)) return;
    const config = await getOrCreateConfig();
    const body = req.body || {};

    const merged = {
      ...(config.image.toObject ? config.image.toObject() : config.image),
      ...(body.provider ? { provider: body.provider === 'openai' ? 'openai' : 'gemini' } : {}),
      ...(body.baseUrl ? { baseUrl: String(body.baseUrl).trim() } : {}),
      ...(body.model ? { model: String(body.model).trim() } : {}),
      ...(body.apiKey && String(body.apiKey).trim() ? { apiKey: String(body.apiKey).trim() } : {}),
      ...(body.requestHeaders ? { requestHeaders: normalizeHeaderRows(body.requestHeaders) } : {}),
    };

    const result = await testImageConnection(merged);

    return res.status(200).json({
      status: 'success',
      message: `Connected to ${result.provider} image API successfully.`,
      data: result,
    });
  } catch (error) {
    return res.status(400).json({
      status: 'fail',
      message: error.message || 'Image AI connection test failed.',
    });
  }
};

/* ------------------------------------------------------------------ */
/* POST /api/ai-config/test/text                                       */
/* ------------------------------------------------------------------ */

exports.testTextAIConfig = async (req, res) => {
  try {
    if (!ensureAdmin(req, res)) return;
    const config = await getOrCreateConfig();
    const body = req.body || {};

    const merged = {
      ...(config.text.toObject ? config.text.toObject() : config.text),
      ...(body.provider ? { provider: body.provider === 'ollama' ? 'ollama' : 'openai' } : {}),
      ...(body.baseUrl ? { baseUrl: String(body.baseUrl).trim() } : {}),
      ...(body.apiKey && String(body.apiKey).trim() ? { apiKey: String(body.apiKey).trim() } : {}),
      ...(body.requestHeaders ? { requestHeaders: normalizeHeaderRows(body.requestHeaders) } : {}),
      ...(body.timeoutMs ? { timeoutMs: clampTimeout(body.timeoutMs, 30000) } : {}),
      ...(body.clearApiKey === true ? { apiKey: '' } : {}),
    };

    const result = await listTextModels(merged);

    return res.status(200).json({
      status: 'success',
      message: `Connected successfully. ${result.models.length} model(s) available.`,
      data: result,
    });
  } catch (error) {
    return res.status(400).json({
      status: 'fail',
      message: error.message || 'Text AI connection test failed.',
    });
  }
};
