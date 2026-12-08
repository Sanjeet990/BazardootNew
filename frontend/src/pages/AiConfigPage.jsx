import { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Image as ImageIcon,
  Sparkles,
  Save,
  PlugZap,
  Loader2,
  Plus,
  Trash2,
  KeyRound,
  ShieldCheck,
  Info,
  ChevronDown,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

const PROVIDER_DEFAULTS = {
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash-image',
  },
  openai: {
    label: 'OpenAI-compatible',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-image-1',
  },
};

const EMPTY_HEADER = { key: '', value: '' };

function HeaderEditor({ rows, onChange, disabled }) {
  const update = (index, field, value) => {
    const next = rows.map((row, i) => (i === index ? { ...row, [field]: value } : row));
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {rows.length === 0 && (
        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          No extra headers. Add one if your provider requires custom headers (e.g. organization or gateway keys).
        </p>
      )}

      {rows.map((row, index) => (
        <div key={index} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={row.key}
            onChange={(e) => update(index, 'key', e.target.value)}
            disabled={disabled}
            placeholder="Header name"
            className="flex-1 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 font-mono disabled:opacity-60"
          />
          <input
            type="text"
            value={row.value}
            onChange={(e) => update(index, 'value', e.target.value)}
            disabled={disabled}
            placeholder="Header value"
            className="flex-[1.4] bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 font-mono disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            disabled={disabled}
            aria-label="Remove header"
            className="self-start sm:self-auto inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}

      {rows.length < 20 && (
        <button
          type="button"
          onClick={() => onChange([...rows, { ...EMPTY_HEADER }])}
          disabled={disabled}
          className="inline-flex items-center space-x-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add request header</span>
        </button>
      )}
    </div>
  );
}

const inputClass =
  'w-full bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60';

const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-200';

export default function AiConfigPage() {
  const [tab, setTab] = useState('image');
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(null);
  const [testingSection, setTestingSection] = useState(null);

  // Image AI form
  const [imageForm, setImageForm] = useState({
    enabled: false,
    provider: 'gemini',
    apiKey: '',
    baseUrl: PROVIDER_DEFAULTS.gemini.baseUrl,
    model: PROVIDER_DEFAULTS.gemini.model,
    requestHeaders: [],
    timeoutSeconds: 120,
    defaultPrompt: '',
    hasApiKey: false,
    clearApiKey: false,
  });

  // Text AI form
  const [textForm, setTextForm] = useState({
    enabled: false,
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    modelsInput: '',
    defaultModel: '',
    requestHeaders: [],
    timeoutSeconds: 60,
    hasApiKey: false,
    clearApiKey: false,
  });
  const [availableModels, setAvailableModels] = useState([]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/ai-config');
      const data = res.data?.data || {};
      const image = data.image || {};
      const text = data.text || {};

      setImageForm({
        enabled: Boolean(image.enabled),
        provider: image.provider || 'gemini',
        apiKey: '',
        baseUrl: image.baseUrl || PROVIDER_DEFAULTS.gemini.baseUrl,
        model: image.model || PROVIDER_DEFAULTS.gemini.model,
        requestHeaders: image.requestHeaders || [],
        timeoutSeconds: Math.round((image.timeoutMs || 120000) / 1000),
        defaultPrompt: image.defaultPrompt || '',
        hasApiKey: Boolean(image.hasApiKey),
        clearApiKey: false,
      });

      setTextForm({
        enabled: Boolean(text.enabled),
        baseUrl: text.baseUrl || 'https://api.openai.com/v1',
        apiKey: '',
        modelsInput: (text.models || []).join(', '),
        defaultModel: text.defaultModel || '',
        requestHeaders: text.requestHeaders || [],
        timeoutSeconds: Math.round((text.timeoutMs || 60000) / 1000),
        hasApiKey: Boolean(text.hasApiKey),
        clearApiKey: false,
      });
      setAvailableModels(text.models || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load AI configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const parsedTextModels = [
    ...new Set(
      textForm.modelsInput
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
    ),
  ];

  const changeImageProvider = (provider) => {
    const defaults = PROVIDER_DEFAULTS[provider] || PROVIDER_DEFAULTS.gemini;
    setImageForm((prev) => ({
      ...prev,
      provider,
      baseUrl: defaults.baseUrl,
      model: defaults.model,
    }));
  };

  const saveImage = async () => {
    setSavingSection('image');
    try {
      const res = await apiClient.put('/api/ai-config/image', {
        enabled: imageForm.enabled,
        provider: imageForm.provider,
        apiKey: imageForm.apiKey,
        baseUrl: imageForm.baseUrl,
        model: imageForm.model,
        requestHeaders: imageForm.requestHeaders,
        timeoutMs: Math.round(Number(imageForm.timeoutSeconds || 120) * 1000),
        defaultPrompt: imageForm.defaultPrompt,
        clearApiKey: imageForm.clearApiKey,
      });
      const image = res.data?.data?.image;
      if (image) {
        setImageForm((prev) => ({
          ...prev,
          apiKey: '',
          hasApiKey: Boolean(image.hasApiKey),
          clearApiKey: false,
        }));
      }
      toast.success(res.data?.message || 'Image AI configuration saved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save Image AI configuration.');
    } finally {
      setSavingSection(null);
    }
  };

  const testImage = async () => {
    setTestingSection('image');
    try {
      const res = await apiClient.post('/api/ai-config/test/image', {
        provider: imageForm.provider,
        baseUrl: imageForm.baseUrl,
        model: imageForm.model,
        apiKey: imageForm.apiKey || undefined,
        requestHeaders: imageForm.requestHeaders,
      });
      const count = res.data?.data?.models?.length;
      toast.success(
        count ? `${res.data.message} (${count} models found)` : res.data?.message || 'Connection successful.'
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image AI connection test failed.');
    } finally {
      setTestingSection(null);
    }
  };

  const saveText = async () => {
    setSavingSection('text');
    try {
      const res = await apiClient.put('/api/ai-config/text', {
        enabled: textForm.enabled,
        baseUrl: textForm.baseUrl,
        apiKey: textForm.apiKey,
        models: parsedTextModels,
        defaultModel: textForm.defaultModel,
        requestHeaders: textForm.requestHeaders,
        timeoutMs: Math.round(Number(textForm.timeoutSeconds || 60) * 1000),
        clearApiKey: textForm.clearApiKey,
      });
      const text = res.data?.data?.text;
      if (text) {
        setTextForm((prev) => ({
          ...prev,
          apiKey: '',
          hasApiKey: Boolean(text.hasApiKey),
          clearApiKey: false,
          modelsInput: (text.models || []).join(', '),
          defaultModel: text.defaultModel || '',
        }));
        setAvailableModels(text.models || []);
      }
      toast.success(res.data?.message || 'Text AI configuration saved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save Text AI configuration.');
    } finally {
      setSavingSection(null);
    }
  };

  const testText = async () => {
    setTestingSection('text');
    try {
      const res = await apiClient.post('/api/ai-config/test/text', {
        baseUrl: textForm.baseUrl,
        apiKey: textForm.apiKey || undefined,
        requestHeaders: textForm.requestHeaders,
        timeoutMs: Math.round(Number(textForm.timeoutSeconds || 60) * 1000),
      });
      const models = res.data?.data?.models || [];
      if (models.length > 0) {
        setAvailableModels(models);
      }
      toast.success(res.data?.message || 'Connection successful.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Text AI connection test failed.');
    } finally {
      setTestingSection(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-400 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-sky-500 mr-2" />
        <span>Loading AI configuration…</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
          <Bot className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>AI Configuration</span>
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Connect an image model for gallery enhancement and an OpenAI-compatible text model for AI assisted admin
          tools.
        </p>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
        <button
          type="button"
          onClick={() => setTab('image')}
          className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
            tab === 'image'
              ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>Image AI</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('text')}
          className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
            tab === 'text'
              ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>Text AI</span>
        </button>
      </div>

      {/* Info banner */}
      <div className="flex items-start space-x-2 p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/50">
        <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
          API keys are stored server-side and are never returned to the browser. Leave the key field blank when saving
          to keep the existing key.
        </p>
      </div>

      {/* ============================ IMAGE AI ============================ */}
      {tab === 'image' && (
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <div className="p-4 sm:p-5 space-y-4 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span>Image AI (Enhance with AI)</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Used by the media gallery enhancement modal.
                </p>
              </div>
              <label className="inline-flex items-center space-x-2 cursor-pointer shrink-0">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {imageForm.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={imageForm.enabled}
                  onChange={(e) => setImageForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="w-9 h-5 appearance-none rounded-full bg-slate-300 dark:bg-slate-700 checked:bg-emerald-500 relative transition-colors cursor-pointer before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:w-4 before:h-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
                />
              </label>
            </div>

            {!imageForm.enabled && (
              <div className="flex items-start space-x-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Enhancement is disabled. Enable it after saving a valid provider and key.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className={labelClass}>Provider</label>
                <div className="relative">
                  <select
                    value={imageForm.provider}
                    onChange={(e) => changeImageProvider(e.target.value)}
                    className={`${inputClass} appearance-none pr-9`}
                  >
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI-compatible (/images/edits)</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Model</label>
                <input
                  type="text"
                  value={imageForm.model}
                  onChange={(e) => setImageForm((prev) => ({ ...prev, model: e.target.value }))}
                  placeholder={PROVIDER_DEFAULTS[imageForm.provider].model}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Base URL</label>
                <input
                  type="url"
                  value={imageForm.baseUrl}
                  onChange={(e) => setImageForm((prev) => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder={PROVIDER_DEFAULTS[imageForm.provider].baseUrl}
                  className={inputClass}
                />
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  Gemini uses <code>…/v1beta</code>; OpenAI-compatible gateways use their <code>/v1</code> base.
                </p>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>API Key</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={imageForm.apiKey}
                    onChange={(e) => setImageForm((prev) => ({ ...prev, apiKey: e.target.value }))}
                    placeholder={
                      imageForm.hasApiKey
                        ? '•••••••••••• (saved — leave blank to keep)'
                        : 'Enter the provider API key'
                    }
                    autoComplete="new-password"
                    className={`${inputClass} pl-9`}
                  />
                </div>
                {imageForm.hasApiKey && (
                  <label className="inline-flex items-center space-x-1.5 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={imageForm.clearApiKey}
                      onChange={(e) => setImageForm((prev) => ({ ...prev, clearApiKey: e.target.checked }))}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                      Remove the stored API key
                    </span>
                  </label>
                )}
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Timeout (seconds)</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={imageForm.timeoutSeconds}
                  onChange={(e) => setImageForm((prev) => ({ ...prev, timeoutSeconds: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Default enhancement prompt</label>
                <textarea
                  rows={2}
                  value={imageForm.defaultPrompt}
                  onChange={(e) => setImageForm((prev) => ({ ...prev, defaultPrompt: e.target.value }))}
                  placeholder="Used as guidance when building enhancement requests"
                  className={`${inputClass} resize-y`}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <label className={labelClass}>Request headers</label>
                <HeaderEditor
                  rows={imageForm.requestHeaders}
                  onChange={(rows) => setImageForm((prev) => ({ ...prev, requestHeaders: rows }))}
                  disabled={savingSection === 'image'}
                />
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={testImage}
              disabled={testingSection === 'image' || savingSection === 'image'}
              className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {testingSection === 'image' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PlugZap className="w-4 h-4" />
              )}
              <span>{testingSection === 'image' ? 'Testing…' : 'Test connection'}</span>
            </button>
            <button
              type="button"
              onClick={saveImage}
              disabled={savingSection === 'image' || testingSection === 'image'}
              className="inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              {savingSection === 'image' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{savingSection === 'image' ? 'Saving…' : 'Save Image AI'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ============================ TEXT AI ============================ */}
      {tab === 'text' && (
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <div className="p-4 sm:p-5 space-y-4 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <Bot className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Text AI (OpenAI-compatible)</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Works with OpenAI, OpenRouter, Groq, Ollama, LM Studio or any compatible gateway.
                </p>
              </div>
              <label className="inline-flex items-center space-x-2 cursor-pointer shrink-0">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {textForm.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={textForm.enabled}
                  onChange={(e) => setTextForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="w-9 h-5 appearance-none rounded-full bg-slate-300 dark:bg-slate-700 checked:bg-emerald-500 relative transition-colors cursor-pointer before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:w-4 before:h-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Base URL</label>
                <input
                  type="url"
                  value={textForm.baseUrl}
                  onChange={(e) => setTextForm((prev) => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder="https://api.openai.com/v1"
                  className={inputClass}
                />
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  The app calls <code>{textForm.baseUrl?.replace(/\/+$/, '')}/chat/completions</code>
                </p>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>API Key</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={textForm.apiKey}
                    onChange={(e) => setTextForm((prev) => ({ ...prev, apiKey: e.target.value }))}
                    placeholder={
                      textForm.hasApiKey
                        ? '•••••••••••• (saved — leave blank to keep)'
                        : 'Enter the API key (sk-…)'
                    }
                    autoComplete="new-password"
                    className={`${inputClass} pl-9`}
                  />
                </div>
                {textForm.hasApiKey && (
                  <label className="inline-flex items-center space-x-1.5 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={textForm.clearApiKey}
                      onChange={(e) => setTextForm((prev) => ({ ...prev, clearApiKey: e.target.checked }))}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                      Remove the stored API key
                    </span>
                  </label>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Models</label>
                <input
                  type="text"
                  value={textForm.modelsInput}
                  onChange={(e) => setTextForm((prev) => ({ ...prev, modelsInput: e.target.value }))}
                  placeholder="gpt-4o-mini, gpt-4.1, llama-3.3-70b"
                  className={inputClass}
                />
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  Comma separated. Use “Test connection” to fetch the provider’s catalogue.
                </p>
                {parsedTextModels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {parsedTextModels.slice(0, 12).map((model) => (
                      <span
                        key={model}
                        className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[10px] font-semibold font-mono"
                      >
                        {model}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Default model</label>
                <div className="relative">
                  <select
                    value={textForm.defaultModel}
                    onChange={(e) => setTextForm((prev) => ({ ...prev, defaultModel: e.target.value }))}
                    className={`${inputClass} appearance-none pr-9`}
                  >
                    <option value="">Select a default model</option>
                    {[...new Set([...parsedTextModels, ...availableModels])].map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Timeout (seconds)</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={textForm.timeoutSeconds}
                  onChange={(e) => setTextForm((prev) => ({ ...prev, timeoutSeconds: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <label className={labelClass}>Request headers</label>
                <HeaderEditor
                  rows={textForm.requestHeaders}
                  onChange={(rows) => setTextForm((prev) => ({ ...prev, requestHeaders: rows }))}
                  disabled={savingSection === 'text'}
                />
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={testText}
              disabled={testingSection === 'text' || savingSection === 'text'}
              className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {testingSection === 'text' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PlugZap className="w-4 h-4" />
              )}
              <span>{testingSection === 'text' ? 'Testing…' : 'Test connection'}</span>
            </button>
            <button
              type="button"
              onClick={saveText}
              disabled={savingSection === 'text' || testingSection === 'text'}
              className="inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              {savingSection === 'text' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{savingSection === 'text' ? 'Saving…' : 'Save Text AI'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
