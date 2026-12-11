import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

const RESULT_LABELS = {
  name: 'Product name',
  slug: 'URL slug',
  shortDescription: 'Short description',
  description: 'Description',
  highlights: 'Highlights',
  tags: 'Tags',
  specifications: 'Specifications',
  metaTitle: 'Meta title',
  metaDescription: 'Meta description',
  metaKeywords: 'Meta keywords',
  title: 'Title',
  content: 'Content',
  text: 'Text',
  reply: 'Reply',
  body: 'Body',
  ctaLabel: 'Button label',
};

const HTML_KEYS = new Set(['content', 'html', 'text']);

function labelFor(key) {
  return RESULT_LABELS[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
}

function sanitizeHtml(html) {
  return String(html)
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|form)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, '');
}

function resultToText(result) {
  if (result === null || result === undefined) return '';
  if (typeof result === 'string') return result;
  try {
    return JSON.stringify(result, null, 2);
  } catch {
    return String(result);
  }
}

const fieldClass =
  'w-full bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60';

const fieldLabelClass = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5';

function ResultValue({ fieldKey, value }) {
  if (value === null || value === undefined || value === '') return null;

  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    if (value.every((item) => item && typeof item === 'object')) {
      return (
        <ul className="space-y-1">
          {value.map((item, index) => (
            <li key={index} className="text-xs text-slate-700 dark:text-slate-200">
              <span className="font-semibold">{item.key || item.name || `Item ${index + 1}`}:</span>{' '}
              {String(item.value ?? item.description ?? '')}
            </li>
          ))}
        </ul>
      );
    }
    return (
      <ul className="list-disc pl-4 space-y-0.5">
        {value.map((item, index) => (
          <li key={index} className="text-xs text-slate-700 dark:text-slate-200">
            {String(item)}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    return <pre className="text-[11px] whitespace-pre-wrap break-words">{resultToText(value)}</pre>;
  }

  if (HTML_KEYS.has(fieldKey) && /<[a-z][\s\S]*>/i.test(String(value))) {
    return (
      <div
        className="prose prose-sm dark:prose-invert max-w-none text-xs break-words [overflow-wrap:anywhere]"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }}
      />
    );
  }

  return <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">{String(value)}</p>;
}

export function AiAssistButton({ onClick, disabled, label = 'AI Assist', compact = false, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center space-x-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-sky-600 hover:from-violet-500 hover:to-sky-500 text-white font-bold shadow-sm shadow-violet-600/20 transition-all disabled:opacity-50 shrink-0 ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      } ${className}`}
    >
      <Sparkles className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>{label}</span>
    </button>
  );
}

export function AiTextButton({ onClick, disabled, label = 'AI' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center space-x-1 text-[11px] font-bold text-violet-600 dark:text-violet-400 hover:text-violet-500 dark:hover:text-violet-300 disabled:opacity-50 transition-colors"
    >
      <Wand2 className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
}

export default function AiAssistModal({
  isOpen,
  onClose,
  taskId,
  title = 'AI Assist',
  description = '',
  fields = [],
  context = {},
  onApply,
  applyLabel = 'Apply to form',
  footerNote = '',
  modelHint = '',
}) {
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Reset the form whenever the modal opens with fresh context/task.
  useEffect(() => {
    if (!isOpen) return;
    const initial = {};
    fields.forEach((field) => {
      if (field.type === 'multiselect') {
        initial[field.key] = Array.isArray(field.defaultValue) ? field.defaultValue : [];
      } else {
        initial[field.key] = field.defaultValue ?? '';
      }
    });
    setValues(initial);
    setResult(null);
    setError('');
    setCopied(false);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, taskId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, loading, onClose]);

  const resultEntries = useMemo(() => {
    if (!result || typeof result !== 'object' || Array.isArray(result)) return [];
    return Object.entries(result).filter(([, value]) => {
      if (value === null || value === undefined || value === '') return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    });
  }, [result]);

  if (!isOpen) return null;

  const updateValue = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const generate = async () => {
    const missing = fields.find((field) => {
      if (!field.required) return false;
      const v = values[field.key];
      if (Array.isArray(v)) return v.length === 0;
      return !String(v || '').trim();
    });
    if (missing) {
      toast.warning(`${missing.label} is required.`);
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);
    setCopied(false);
    try {
      const res = await apiClient.post(
        '/api/ai-assist/run',
        { taskId, input: values, context },
        { timeout: 240000 }
      );
      const generated = res.data?.data?.result;
      if (generated === undefined || generated === null || generated === '') {
        throw new Error('The AI returned an empty response. Try again with more detail.');
      }
      setResult(generated);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'AI generation failed. Check AI Configuration → Text AI.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const copyResult = async () => {
    const text = resultToText(result);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy to the clipboard.');
    }
  };

  const apply = () => {
    if (!result) return;
    onApply?.(result);
    onClose?.();
  };

  const isTextResult = typeof result === 'string';

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-3xl my-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-sky-600 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <span>{title}</span>
                <Sparkles className="w-3.5 h-3.5 text-violet-500" />
              </h3>
              {description && (
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close AI assistant"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {fields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map((field) => {
                const isWide = field.type === 'textarea' || field.wide;
                return (
                  <div key={field.key} className={isWide ? 'sm:col-span-2' : ''}>
                    <label className={fieldLabelClass} htmlFor={`ai-field-${field.key}`}>
                      {field.label}
                      {field.required && <span className="text-rose-500"> *</span>}
                    </label>
                    {field.type === 'textarea' ? (
                      <textarea
                        id={`ai-field-${field.key}`}
                        rows={field.rows || 3}
                        value={values[field.key] ?? ''}
                        onChange={(e) => updateValue(field.key, e.target.value)}
                        placeholder={field.placeholder || ''}
                        disabled={loading}
                        className={`${fieldClass} resize-y`}
                      />
                    ) : field.type === 'select' ? (
                      <select
                        id={`ai-field-${field.key}`}
                        value={values[field.key] ?? ''}
                        onChange={(e) => updateValue(field.key, e.target.value)}
                        disabled={loading}
                        className={fieldClass}
                      >
                        {(field.options || []).map((option) => {
                          const value = typeof option === 'string' ? option : option.value;
                          const label = typeof option === 'string' ? option : option.label;
                          return (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                    ) : field.type === 'multiselect' ? (
                      <div
                        id={`ai-field-${field.key}`}
                        className={`${fieldClass} max-h-40 overflow-y-auto space-y-1.5 py-2`}
                        role="group"
                        aria-label={field.label}
                      >
                        {(field.options || []).length === 0 ? (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500">No options available.</p>
                        ) : (
                          (field.options || []).map((option) => {
                            const value = typeof option === 'string' ? option : option.value;
                            const label = typeof option === 'string' ? option : option.label;
                            const selected = Array.isArray(values[field.key]) && values[field.key].includes(value);
                            return (
                              <label key={value} className="flex items-center space-x-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={loading}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setValues((prev) => {
                                      const current = Array.isArray(prev[field.key]) ? prev[field.key] : [];
                                      return {
                                        ...prev,
                                        [field.key]: checked
                                          ? [...current, value]
                                          : current.filter((v) => v !== value),
                                      };
                                    });
                                  }}
                                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                                />
                                <span className="text-xs text-slate-700 dark:text-slate-200">{label}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    ) : (
                      <input
                        id={`ai-field-${field.key}`}
                        type="text"
                        value={values[field.key] ?? ''}
                        onChange={(e) => updateValue(field.key, e.target.value)}
                        placeholder={field.placeholder || ''}
                        disabled={loading}
                        className={fieldClass}
                      />
                    )}
                    {field.hint && (
                      <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">{field.hint}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div className="flex items-start space-x-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60">
              <Info className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-700 dark:text-rose-300 leading-snug">{error}</p>
            </div>
          )}

          {/* Result preview */}
          {result && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                  <span>Generated draft</span>
                </p>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={copyResult}
                    className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={generate}
                    disabled={loading}
                    className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/40 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Regenerate</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 space-y-3 max-h-[38vh] overflow-y-auto">
                {isTextResult ? (
                  <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">{result}</p>
                ) : resultEntries.length === 0 ? (
                  <p className="text-xs text-slate-400">The AI returned an empty object.</p>
                ) : (
                  resultEntries.map(([key, value]) => (
                    <div key={key}>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                        {labelFor(key)}
                      </p>
                      <ResultValue fieldKey={key} value={value} />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {!result && !loading && !error && (
            <div className="flex items-start space-x-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
                AI drafts are a starting point. Review facts, prices, legal wording and compliance before publishing.
              </p>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-8 space-y-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Writing your draft…</p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center max-w-sm">
                Local Ollama models can take a minute or more. Keep this window open.
              </p>
            </div>
          )}

          {modelHint && !loading && (
            <p className="text-[10px] text-slate-400 dark:text-slate-500">{modelHint}</p>
          )}
          {footerNote && <p className="text-[10px] text-slate-400 dark:text-slate-500">{footerNote}</p>}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            className="inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-sky-600 hover:from-violet-500 hover:to-sky-500 text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            <span>{loading ? 'Generating…' : result ? 'Generate again' : 'Generate with AI'}</span>
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!result || loading}
            className="inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>{applyLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
