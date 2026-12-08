import { useState } from 'react';
import { ArrowLeft, Save, Tag, Loader2, Sparkles, FolderOpen, Calendar, HardDrive } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { mediaFileUrl, formatBytes, formatMediaDate, parseTagInput } from '../utils/media';

export default function MediaEditPage({ asset, onBack, onSaved }) {
  const [caption, setCaption] = useState(asset?.caption || '');
  const [tagsInput, setTagsInput] = useState((asset?.tags || []).join(', '));
  const [saving, setSaving] = useState(false);

  if (!asset) return null;

  const tags = parseTagInput(tagsInput);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/media/${asset._id}`, {
        caption: caption.trim(),
        tags,
      });
      toast.success('Image details updated.');
      onSaved?.(res.data?.data || { ...asset, caption: caption.trim(), tags });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update image details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start space-x-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Back to gallery"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Edit Image Details
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate" title={asset.originalName}>
              {asset.originalName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 shrink-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving…' : 'Save Changes'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Preview */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3">
          <div className="aspect-square w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
            <img
              src={mediaFileUrl(asset)}
              alt={asset.caption || asset.originalName}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center space-x-1.5">
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate" title={asset.originalName}>{asset.originalName}</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
              <span>{formatBytes(asset.size)}</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{formatMediaDate(asset.createdAt, true)}</span>
            </div>
            {asset.isAIEnhanced && (
              <div className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Enhanced</span>
              </div>
            )}
          </div>

          {asset.isAIEnhanced && asset.enhancementQuery && (
            <div className="p-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400 mb-1">
                Enhancement prompt
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {asset.enhancementQuery}
              </p>
            </div>
          )}
        </div>

        {/* Form */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="media-caption" className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Caption
            </label>
            <textarea
              id="media-caption"
              rows={4}
              maxLength={500}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Describe this image so it can be found later…"
              className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 resize-y"
            />
            <p className="text-[10px] text-slate-400 dark:text-slate-500 text-right">
              {caption.length}/500
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="media-tags" className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Tags
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="media-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="summer, banner, electronics, offer"
                className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500">
              Separate tags with commas. Tags are searchable from the gallery.
            </p>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[11px] font-semibold"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onBack}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving…' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
