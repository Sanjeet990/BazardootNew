const axios = require('axios');
const FormData = require('form-data');

/**
 * Image AI Service
 *
 * A thin provider abstraction used by the admin media gallery's "Enhance with AI"
 * action. Two providers are supported:
 *
 *  1. gemini  -> Google Generative Language API (inline image + prompt)
 *  2. openai  -> Any OpenAI-compatible `/images/edits` endpoint
 *                (OpenAI gpt-image-1, Azure-compatible gateways, self hosted
 *                proxies, etc.)
 *
 * Secrets are never included in thrown error messages.
 */

const DEFAULT_MODELS = {
  gemini: 'gemini-2.5-flash-image',
  openai: 'gpt-image-1',
};

function sanitizeEndpoint(baseUrl) {
  return String(baseUrl || '').replace(/[?&]key=[^&]*/gi, '').replace(/\/+$/, '');
}

function normalizeHeaders(rawHeaders = []) {
  const headers = {};
  if (!Array.isArray(rawHeaders)) return headers;
  rawHeaders.forEach((h) => {
    const key = String(h?.key || '').trim();
    const value = String(h?.value || '').trim();
    if (key && value) headers[key] = value;
  });
  return headers;
}

function guessMimeFromBuffer(buffer) {
  if (!buffer || buffer.length < 12) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
  if (buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP') {
    return 'image/webp';
  }
  if (buffer.slice(0, 3).toString() === 'GIF') return 'image/gif';
  return 'image/png';
}

function buildHeaders(config, extra = {}) {
  return {
    ...normalizeHeaders(config.requestHeaders),
    ...extra,
  };
}

function friendlyError(error, provider) {
  const status = error.response?.status;
  const apiMessage =
    error.response?.data?.error?.message ||
    error.response?.data?.message ||
    error.response?.data?.error ||
    (typeof error.response?.data === 'string' ? error.response.data.slice(0, 300) : '');

  if (status) {
    return `Image AI provider (${provider}) responded with HTTP ${status}${
      apiMessage ? `: ${typeof apiMessage === 'string' ? apiMessage : JSON.stringify(apiMessage)}` : ''
    }.`;
  }
  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message)) {
    return `Image AI provider (${provider}) timed out. Increase the timeout in AI Configuration.`;
  }
  return `Image AI request failed (${provider}): ${error.message || 'Unknown error'}`;
}

/* ------------------------------------------------------------------ */
/* Gemini provider                                                     */
/* ------------------------------------------------------------------ */

async function enhanceWithGemini(config, prompt, fileBuffer, mimeType) {
  const baseUrl = String(config.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = config.model || DEFAULT_MODELS.gemini;
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  const fullPrompt = String(prompt || config.defaultPrompt || '').trim();

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: fullPrompt },
          {
            inline_data: {
              mime_type: mimeType || 'image/png',
              data: fileBuffer.toString('base64'),
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
    },
  };

  const requestConfig = {
    headers: buildHeaders(config, {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.apiKey,
    }),
    timeout: config.timeoutMs || 120000,
    maxBodyLength: Infinity,
  };

  let response;
  try {
    response = await axios.post(url, body, requestConfig);
  } catch (error) {
    // Some Gemini image models reject responseModalities; retry once without it.
    if (error.response?.status === 400 && /responseModalities|generationConfig/i.test(JSON.stringify(error.response?.data || ''))) {
      delete body.generationConfig;
      response = await axios.post(url, body, requestConfig);
    } else {
      throw error;
    }
  }

  const parts =
    response.data?.candidates?.flatMap((c) => c?.content?.parts || []) ||
    response.data?.candidates?.[0]?.content?.parts ||
    [];

  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) {
      return {
        buffer: Buffer.from(inline.data, 'base64'),
        mimeType: inline.mimeType || inline.mime_type || 'image/png',
        provider: 'gemini',
        model,
        text: parts.find((p) => typeof p.text === 'string' && p.text.trim())?.text || '',
      };
    }
  }

  const blockedReason = response.data?.promptFeedback?.blockReason;
  throw new Error(
    blockedReason
      ? `The image enhancement request was blocked by the provider (${blockedReason}).`
      : 'The image AI provider did not return an image. Check the model name and prompt.'
  );
}

/* ------------------------------------------------------------------ */
/* OpenAI-compatible provider                                          */
/* ------------------------------------------------------------------ */

async function enhanceWithOpenAI(config, prompt, fileBuffer, mimeType) {
  const baseUrl = String(config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = config.model || DEFAULT_MODELS.openai;
  const url = `${baseUrl}/images/edits`;

  const extension =
    mimeType === 'image/jpeg' ? '.jpg' : mimeType === 'image/webp' ? '.webp' : '.png';

  const form = new FormData();
  form.append('model', model);
  form.append('prompt', String(prompt || config.defaultPrompt || '').trim());
  form.append('n', '1');
  form.append('image', fileBuffer, {
    filename: `source${extension}`,
    contentType: mimeType || 'image/png',
  });

  const response = await axios.post(url, form, {
    headers: buildHeaders(config, {
      ...form.getHeaders(),
      Authorization: `Bearer ${config.apiKey}`,
    }),
    timeout: config.timeoutMs || 120000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const item = Array.isArray(response.data?.data) ? response.data.data[0] : null;
  if (!item) {
    throw new Error('The image AI provider returned an empty response.');
  }

  let buffer = null;
  let outputMime = 'image/png';

  if (item.b64_json) {
    buffer = Buffer.from(item.b64_json, 'base64');
  } else if (item.url) {
    const fileResponse = await axios.get(item.url, {
      timeout: config.timeoutMs || 120000,
      responseType: 'arraybuffer',
      headers: buildHeaders(config),
    });
    buffer = Buffer.from(fileResponse.data);
    outputMime = fileResponse.headers?.['content-type'] || guessMimeFromBuffer(buffer);
  }

  if (!buffer || buffer.length === 0) {
    throw new Error('The image AI provider did not return image data.');
  }

  return {
    buffer,
    mimeType: outputMime,
    provider: 'openai',
    model,
    text: item.revised_prompt || '',
  };
}

/**
 * Enhance / edit an image using the configured provider.
 *
 * @returns {Promise<{buffer: Buffer, mimeType: string, provider: string, model: string, text: string}>}
 */
async function enhanceImage({ fileBuffer, mimeType, prompt, config }) {
  if (!config || !config.apiKey) {
    throw new Error('Image AI is not configured. Add an API key in AI Configuration → Image AI.');
  }
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new Error('No source image data available for enhancement.');
  }

  const effectivePrompt = (prompt || config.defaultPrompt || '').trim();
  if (!effectivePrompt) {
    throw new Error('An enhancement prompt is required.');
  }

  const provider = config.provider === 'openai' ? 'openai' : 'gemini';

  try {
    if (provider === 'openai') {
      return await enhanceWithOpenAI(config, effectivePrompt, fileBuffer, mimeType);
    }
    return await enhanceWithGemini(config, effectivePrompt, fileBuffer, mimeType);
  } catch (error) {
    throw new Error(friendlyError(error, provider));
  }
}

/**
 * Lightweight credential check used by the "Test connection" button.
 */
async function testImageConnection(config) {
  if (!config?.apiKey) {
    throw new Error('Add an API key before testing the connection.');
  }

  const provider = config.provider === 'openai' ? 'openai' : 'gemini';
  const baseUrl = sanitizeEndpoint(config.baseUrl);

  try {
    if (provider === 'gemini') {
      const res = await axios.get(`${baseUrl}/models`, {
        headers: buildHeaders(config, { 'x-goog-api-key': config.apiKey }),
        timeout: 20000,
      });
      const models = (res.data?.models || []).map((m) => String(m.name || '').replace('models/', ''));
      return { ok: true, provider, models: models.slice(0, 100) };
    }

    const res = await axios.get(`${baseUrl}/models`, {
      headers: buildHeaders(config, { Authorization: `Bearer ${config.apiKey}` }),
      timeout: 20000,
    });
    const models = (res.data?.data || []).map((m) => m.id).filter(Boolean);
    return { ok: true, provider, models: models.slice(0, 100) };
  } catch (error) {
    throw new Error(friendlyError(error, provider));
  }
}

module.exports = {
  DEFAULT_MODELS,
  enhanceImage,
  testImageConnection,
  normalizeHeaders,
  sanitizeEndpoint,
  guessMimeFromBuffer,
  extensionForMime: (mimeType) =>
    mimeType === 'image/jpeg' ? '.jpg' : mimeType === 'image/webp' ? '.webp' : '.png',
};
