const axios = require('axios');

/**
 * Text AI Service
 *
 * Generic text/chat client driven entirely by the admin-provided AI
 * Configuration (provider, base URL, headers, key, models).
 *
 * Supported providers:
 *  - openai : any OpenAI-compatible gateway (/models + /chat/completions)
 *  - ollama : native Ollama API (/api/tags + /api/chat) with an automatic
 *             fallback to the OpenAI-compatible endpoints (/v1/models and
 *             /v1/chat/completions) exposed by recent Ollama releases.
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

function providerOf(config) {
  return String(config?.provider || '').toLowerCase() === 'ollama' ? 'ollama' : 'openai';
}

function normalizeBaseUrl(baseUrl, fallback) {
  return String(baseUrl || fallback || '').trim().replace(/\/+$/, '');
}

function baseUrlOf(config) {
  return normalizeBaseUrl(config?.baseUrl, providerOf(config) === 'ollama' ? 'http://127.0.0.1:11434' : 'https://api.openai.com/v1');
}

/**
 * Ollama is usually served from a bare host (`http://127.0.0.1:11434`), but
 * admins often paste the OpenAI-compatible base (`…/v1`) or the native API
 * base (`…/api`). Build every plausible root so requests succeed either way.
 */
function ollamaRootCandidates(baseUrl) {
  const clean = normalizeBaseUrl(baseUrl, 'http://127.0.0.1:11434');
  const roots = [clean];
  if (/\/v1$/i.test(clean)) roots.push(clean.replace(/\/v1$/i, ''));
  if (/\/api$/i.test(clean)) roots.push(clean.replace(/\/api$/i, ''));
  return [...new Set(roots.filter(Boolean))];
}

function uniqueModels(list) {
  const seen = new Set();
  const out = [];
  list.forEach((item) => {
    const value = String(item || '').trim();
    if (!value) return;
    const key = value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(value);
  });
  return out.sort((a, b) => a.localeCompare(b));
}

function headersOf(config) {
  const headers = { ...normalizeHeaders(config?.requestHeaders) };
  const apiKey = String(config?.apiKey || '').trim();
  const hasAuthorizationHeader = Object.keys(headers).some((key) => key.toLowerCase() === 'authorization');
  if (apiKey && !hasAuthorizationHeader) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function friendlyError(error, provider) {
  const status = error.response?.status;
  const rawApiError = error.response?.data?.error;
  const apiMessage =
    (rawApiError && typeof rawApiError === 'object' ? rawApiError.message : rawApiError) ||
    error.response?.data?.message ||
    (typeof error.response?.data === 'string' ? error.response.data.slice(0, 300) : '');

  if (error.code === 'ECONNREFUSED') {
    return provider === 'ollama'
      ? 'Could not reach Ollama. Make sure Ollama is running and the base URL is correct (for example http://127.0.0.1:11434).'
      : 'Could not reach the text AI provider. Check the base URL and that the provider is online.';
  }
  if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
    return 'The text AI provider host could not be resolved. Check the base URL.';
  }
  if (status) {
    return `Text AI provider responded with HTTP ${status}${apiMessage ? `: ${apiMessage}` : '.'}`;
  }
  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message)) {
    return 'Text AI provider timed out. Increase the timeout in AI Configuration → Text AI.';
  }
  return `Text AI request failed: ${error.message || 'Unknown error'}`;
}

/**
 * Fetch the model catalogue.
 * - OpenAI-compatible: GET {base}/models
 * - Ollama: GET {root}/api/tags (falls back to {root}/v1/models)
 */
async function listTextModels(config = {}) {
  const provider = providerOf(config);
  const timeout = config.timeoutMs || 30000;

  if (provider === 'openai' && !String(config?.apiKey || '').trim()) {
    throw new Error('Add an API key before testing the connection.');
  }

  if (provider === 'ollama') {
    const roots = ollamaRootCandidates(config.baseUrl);
    const failures = [];

    // 1. Native Ollama tags endpoint.
    for (const root of roots) {
      try {
        const res = await axios.get(`${root}/api/tags`, {
          headers: headersOf(config),
          timeout,
        });
        const models = uniqueModels(
          (res.data?.models || []).map((m) => m?.name || m?.model || m?.id)
        );
        return { ok: true, provider, models };
      } catch (error) {
        failures.push(error);
      }
    }

    // 2. OpenAI-compatible models endpoint exposed by Ollama.
    for (const root of roots) {
      try {
        const res = await axios.get(`${root}/v1/models`, {
          headers: headersOf(config),
          timeout,
        });
        const models = uniqueModels(
          (res.data?.data || res.data?.models || []).map((m) => (typeof m === 'string' ? m : m?.id || m?.name))
        );
        return { ok: true, provider, models };
      } catch (error) {
        failures.push(error);
      }
    }

    throw new Error(friendlyError(failures[0] || new Error('Ollama did not respond.'), provider));
  }

  const baseUrl = baseUrlOf(config);
  const candidates = [baseUrl];
  if (!/\/v1$/i.test(baseUrl)) candidates.push(`${baseUrl}/v1`);

  let lastError = null;
  for (const candidate of candidates) {
    try {
      const res = await axios.get(`${candidate}/models`, {
        headers: headersOf(config),
        timeout,
      });
      const models = uniqueModels(
        (res.data?.data || res.data?.models || []).map((m) => (typeof m === 'string' ? m : m?.id || m?.name))
      );
      return { ok: true, provider, models };
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(friendlyError(lastError || new Error('No models endpoint responded.'), provider));
}

/**
 * Minimal chat completion helper used by every AI-assisted feature.
 */
async function createChatCompletion(config, messages, options = {}) {
  const provider = providerOf(config);
  const model = options.model || config?.defaultModel || config?.models?.[0];
  if (!model) {
    throw new Error('No Text AI model is configured. Pick a model in AI Configuration → Text AI.');
  }

  const temperature = options.temperature ?? 0.6;
  const maxTokens = Number(options.maxTokens) || undefined;
  const timeout = config?.timeoutMs || 60000;
  const wantsJson = options.json === true;

  if (provider === 'ollama') {
    const roots = ollamaRootCandidates(config.baseUrl);
    const failures = [];

    // 1. Native Ollama chat endpoint.
    const body = {
      model,
      messages,
      stream: false,
      options: { temperature },
    };
    if (maxTokens) body.options.num_predict = maxTokens;
    if (wantsJson) body.format = 'json';

    for (const root of roots) {
      try {
        const res = await axios.post(`${root}/api/chat`, body, {
          headers: { ...headersOf(config), 'Content-Type': 'application/json' },
          timeout,
        });
        const content = res.data?.message?.content;
        if (typeof content === 'string' && content.trim()) return content;
        failures.push(new Error('Ollama returned an empty response.'));
      } catch (error) {
        failures.push(error);
      }
    }

    // 2. OpenAI-compatible chat endpoint exposed by Ollama.
    for (const root of roots) {
      try {
        const res = await axios.post(
          `${root}/v1/chat/completions`,
          {
            model,
            messages,
            temperature,
            ...(maxTokens ? { max_tokens: maxTokens } : {}),
          },
          {
            headers: { ...headersOf(config), 'Content-Type': 'application/json' },
            timeout,
          }
        );
        const content = res.data?.choices?.[0]?.message?.content;
        if (typeof content === 'string' && content.trim()) return content;
        failures.push(new Error('Ollama returned an empty response.'));
      } catch (error) {
        failures.push(error);
      }
    }

    throw new Error(friendlyError(failures[0] || new Error('Ollama did not respond.'), provider));
  }

  const baseUrl = baseUrlOf(config);
  const candidates = [baseUrl];
  if (!/\/v1$/i.test(baseUrl)) candidates.push(`${baseUrl}/v1`);

  let lastError = null;
  for (const candidate of candidates) {
    try {
      const res = await axios.post(
        `${candidate}/chat/completions`,
        {
          model,
          messages,
          temperature,
          ...(maxTokens ? { max_tokens: maxTokens } : {}),
        },
        {
          headers: { ...headersOf(config), 'Content-Type': 'application/json' },
          timeout,
        }
      );
      const content = res.data?.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) return content;
      lastError = new Error('The text AI provider returned an empty response.');
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(friendlyError(lastError || new Error('No chat endpoint responded.'), provider));
}

/**
 * Extract JSON from a model reply that may contain markdown fences or
 * explanatory text around the payload.
 */
function parseJsonLoose(raw) {
  if (typeof raw !== 'string') return undefined;
  let text = raw.trim();
  if (!text) return undefined;

  text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');

  const candidates = [];
  if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(text.slice(firstBrace, lastBrace + 1));
  if (firstBracket !== -1 && lastBracket > firstBracket) candidates.push(text.slice(firstBracket, lastBracket + 1));
  candidates.push(text);

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Try the next candidate.
    }
  }
  return undefined;
}

/**
 * Ask the model for a JSON object and parse it. Retries once with a repair
 * prompt when the reply is not valid JSON.
 */
async function createJsonCompletion(config, messages, options = {}) {
  let lastRaw = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const attemptMessages =
      attempt === 0
        ? messages
        : [
            ...messages,
            { role: 'assistant', content: lastRaw || '(empty reply)' },
            {
              role: 'user',
              content:
                'Your previous reply could not be parsed as JSON. Reply again with ONLY one valid JSON object, no markdown fences, no commentary.',
            },
          ];

    lastRaw = await createChatCompletion(config, attemptMessages, { ...options, json: true });
    const parsed = parseJsonLoose(lastRaw);
    if (parsed !== undefined && parsed !== null && typeof parsed === 'object') {
      return parsed;
    }
  }

  throw new Error('The AI model returned an unreadable response. Try again or pick a different model.');
}

module.exports = {
  listTextModels,
  createChatCompletion,
  createJsonCompletion,
  parseJsonLoose,
  normalizeHeaders,
  providerOf,
};
