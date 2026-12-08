import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Wand2, Loader2, Copy, AlertTriangle, Image as ImageIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { mediaFileUrl } from '../utils/media';

const PRESETS = [
  'Improve lighting and colour balance',
  'Clean studio white background',
  'Sharpen details and upscale',
  'Remove the background',
  'Warm, premium commercial tone',
];

export default function MediaEnhanceModal({ asset, onClose, onComplete }) {
  const [query, setQuery] = useState('');
  const [saveAsCopy, setSaveAsCopy] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setQuery('');
    setSaveAsCopy(true);
    setLoading(false);
    setError('');
  }, [asset?._id]);

  useEffect(() => {
    if (!asset) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asset, loading, onClose]);

  if (!asset) return null;

  const handleEnhance = async (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Enter what you would like the AI to improve.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiClient.post(
        `/api/media/${asset._id}/enhance`,
        { query: trimmed, saveAsCopy },
        { timeout: 240000 }
      );
      const enhanced = res.data?.data;
      toast.success(res.data?.message || 'Image enhanced with AI.');
      onComplete?.(enhanced, res.data?.mode || 'copy');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (err.code === 'ECONNABORTED'
          ? 'The AI provider took too long to respond. Please try again.'
          : 'Failed to enhance the image with AI.');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Enhance image with AI"
    >
      <form
        onSubmit={handleEnhance}
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Enhance with AI
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={asset.originalName}>
                {asset.originalName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="flex items-center gap-3">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700">
              <img
                src={mediaFileUrl(asset)}
                alt={asset.originalName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <p className="inline-flex items-center space-x-1">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{asset.mimeType || 'image'}</span>
              </p>
              <p>Describe the enhancement you want. The original stays untouched unless you uncheck “save as copy”.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="enhance-query" className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Enhancement instruction
            </label>
            <textarea
              id="enhance-query"
              rows={3}
              maxLength={1000}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              placeholder="e.g. Place the product on a clean white studio background with soft shadows"
              className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-violet-500 resize-y disabled:opacity-60"
            />
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-slate-400 dark:text-slate-500">
                Be specific for better results. {query.length}/1000
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  onClick={() => setQuery(preset)}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-violet-50 dark:hover:bg-violet-950/40 hover:text-violet-700 dark:hover:text-violet-300 text-slate-600 dark:text-slate-300 text-[10px] font-semibold transition-colors disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start space-x-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={saveAsCopy}
              onChange={(e) => setSaveAsCopy(e.target.checked)}
              disabled={loading}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="min-w-0">
              <span className="flex items-center space-x-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Copy className="w-3.5 h-3.5" />
                <span>Save as a copy</span>
              </span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Keeps the original image and adds the enhanced result as a new gallery item.
              </span>
            </span>
          </label>

          {error && (
            <div className="flex items-start space-x-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-700 dark:text-rose-300 leading-snug">{error}</p>
            </div>
          )}

          {loading && (
            <div className="flex items-center space-x-3 p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50">
              <Loader2 className="w-5 h-5 text-violet-600 dark:text-violet-400 animate-spin shrink-0" />
              <div>
                <p className="text-xs font-bold text-violet-800 dark:text-violet-200">
                  Enhancing your image…
                </p>
                <p className="text-[10px] text-violet-600/80 dark:text-violet-300/80">
                  This can take up to a minute depending on the AI provider.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end space-x-2 p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            <span>{loading ? 'Enhancing…' : 'Enhance'}</span>
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
