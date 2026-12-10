const AIConfig = require('../models/AIConfig');
const { createChatCompletion, createJsonCompletion, providerOf } = require('../utils/textAiService');
const { TASKS, buildMessages, listTasks } = require('../utils/aiAssistTasks');

async function getTextConfig() {
  const config = await AIConfig.findOne({ key: 'default' });
  if (!config?.text) return null;
  return config.text.toObject ? config.text.toObject() : config.text;
}

function notConfigured(res, message) {
  return res.status(503).json({
    status: 'fail',
    code: 'AI_NOT_CONFIGURED',
    message,
  });
}

/* ------------------------------------------------------------------ */
/* GET /api/ai-assist/status                                           */
/* ------------------------------------------------------------------ */

exports.getAiAssistStatus = async (req, res) => {
  try {
    const text = await getTextConfig();
    const enabled = Boolean(text?.enabled);
    const provider = text ? providerOf(text) : 'openai';
    const hasModel = Boolean(text?.defaultModel || text?.models?.length);
    const hasCredentials = provider === 'ollama' || Boolean(text?.apiKey);

    let reason = '';
    if (!enabled) reason = 'Text AI is disabled in AI Configuration.';
    else if (!hasModel) reason = 'No text model is selected in AI Configuration.';
    else if (!hasCredentials) reason = 'The Text AI API key is missing in AI Configuration.';

    return res.status(200).json({
      status: 'success',
      data: {
        available: enabled && hasModel && hasCredentials,
        enabled,
        provider,
        defaultModel: text?.defaultModel || text?.models?.[0] || '',
        models: text?.models || [],
        reason,
        tasks: listTasks(),
      },
    });
  } catch (error) {
    console.error('[AI Assist Status Error]:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to read AI assist status.' });
  }
};

/* ------------------------------------------------------------------ */
/* POST /api/ai-assist/run                                             */
/* ------------------------------------------------------------------ */

exports.runAiAssist = async (req, res) => {
  try {
    const body = req.body || {};
    const taskId = String(body.taskId || '').trim();

    if (!Object.prototype.hasOwnProperty.call(TASKS, taskId)) {
      return res.status(400).json({
        status: 'fail',
        code: 'INVALID_TASK',
        message: 'Unknown AI assist task.',
      });
    }

    const input = body.input && typeof body.input === 'object' && !Array.isArray(body.input) ? body.input : {};
    const context = body.context && typeof body.context === 'object' && !Array.isArray(body.context) ? body.context : {};

    const text = await getTextConfig();
    const provider = text ? providerOf(text) : 'openai';

    if (!text || !text.enabled) {
      return notConfigured(
        res,
        'Text AI is disabled. Enable it in Dashboard → AI Configuration → Text AI.'
      );
    }
    if (provider === 'openai' && !String(text.apiKey || '').trim()) {
      return notConfigured(
        res,
        'The Text AI API key is missing. Add it in Dashboard → AI Configuration → Text AI.'
      );
    }
    if (!text.defaultModel && !text.models?.length) {
      return notConfigured(
        res,
        'No text model is selected. Fetch the model list and pick one in Dashboard → AI Configuration → Text AI.'
      );
    }

    const { task, messages } = buildMessages(taskId, input, context);

    let result;
    try {
      result =
        task.format === 'json'
          ? await createJsonCompletion(text, messages, {
              temperature: task.temperature,
              maxTokens: task.maxTokens,
            })
          : await createChatCompletion(text, messages, {
              temperature: task.temperature,
              maxTokens: task.maxTokens,
            });
    } catch (aiError) {
      return res.status(502).json({
        status: 'fail',
        code: 'AI_PROVIDER_ERROR',
        message: aiError.message || 'The text AI provider failed to generate content.',
      });
    }

    if (typeof result === 'string') {
      result = result.trim();
    }

    return res.status(200).json({
      status: 'success',
      data: {
        taskId,
        format: task.format,
        result,
        provider,
        model: text.defaultModel || text.models?.[0] || '',
      },
    });
  } catch (error) {
    console.error('[AI Assist Run Error]:', error);
    return res.status(500).json({ status: 'error', message: 'AI assist request failed.' });
  }
};
