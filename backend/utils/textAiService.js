const axios = require('axios');

/**
 * Text AI Service
 * Generic OpenAI-compatible text/chat API client driven entirely by the
 * admin-provided AI Configuration (base URL, headers, key, models).
 */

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

function baseUrlOf(config) {
  return String(config?.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
}

function headersOf(config) {
  return {
    ...normalizeHeaders(config?.requestHeaders),
    Authorization: `Bearer ${config?.apiKey || ''}`,
  };
}

function friendlyError(error) {
  const status = error.response?.status;
  const apiMessage =
    error.response?.data?.error?.message ||
    error.response?.data?.message ||
    (typeof error.response?.data === 'string' ? error.response.data.slice(0, 300) : '');

  if (status) {
    return `Text AI provider responded with HTTP ${status}${apiMessage ? `: ${apiMessage}` : '.'}`;
  }
  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message)) {
    return 'Text AI provider timed out. Increase the timeout in AI Configuration.';
  }
  return `Text AI request failed: ${error.message || 'Unknown error'}`;
}

/**
 * Fetch the model catalogue from an OpenAI-compatible /models endpoint.
 */
async function listTextModels(config) {
  if (!config?.apiKey) {
    throw new Error('Add an API key before testing the connection.');
  }

  try {
    const res = await axios.get(`${baseUrlOf(config)}/models`, {
      headers: headersOf(config),
      timeout: config.timeoutMs || 30000,
    });

    const models = (res.data?.data || res.data?.models || [])
      .map((m) => (typeof m === 'string' ? m : m.id || m.name))
      .filter(Boolean);

    return { ok: true, models };
  } catch (error) {
    throw new Error(friendlyError(error));
  }
}

/**
 * Minimal chat completion helper for future AI assisted admin features.
 */
async function createChatCompletion(config, messages, options = {}) {
  if (!config?.apiKey) {
    throw new Error('Text AI is not configured. Add an API key in AI Configuration → Text AI.');
  }

  const model = options.model || config.defaultModel || config.models?.[0];
  if (!model) {
    throw new Error('No Text AI model configured.');
  }

  try {
    const res = await axios.post(
      `${baseUrlOf(config)}/chat/completions`,
      {
        model,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens,
      },
      {
        headers: { ...headersOf(config), 'Content-Type': 'application/json' },
        timeout: config.timeoutMs || 60000,
      }
    );

    return res.data?.choices?.[0]?.message?.content || '';
  } catch (error) {
    throw new Error(friendlyError(error));
  }
}

module.exports = {
  listTextModels,
  createChatCompletion,
};
