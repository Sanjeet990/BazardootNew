import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Sparkles,
  Download,
  Trash2,
  Calendar,
  HardDrive,
  Wand2,
} from 'lucide-react';
import { mediaFileUrl, formatBytes, formatMediaDate } from '../utils/media';

/**
 * Full screen image viewer for the admin media gallery.
 * Shows the image plus its metadata and per-image actions.
 */
export default function MediaViewer({
  asset,
  onClose,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  onEdit,
  onDelete,
  onEnhance,
  onDownload,
}) {
  useEffect(() => {
    if (!asset) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev?.();
      if (e.key === 'ArrowRight' && hasNext) onNext?.();
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [asset, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!asset) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-slate-950/95 backdrop-blur-sm flex flex-col animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Media preview"
    >
      {/* Top bar */}
      <div className="flex items-start justify-between gap-3 px-3 sm:px-6 py-3 border-b border-white/10">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-white truncate" title={asset.caption || asset.originalName}>
            {asset.caption || asset.originalName}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5 text-[10px] sm:text-[11px] text-slate-400">
            <span className="inline-flex items-center space-x-1">
              <HardDrive className="w-3 h-3" />
              <span>{formatBytes(asset.size)}</span>
            </span>
            <span className="inline-flex items-center space-x-1">
              <Calendar className="w-3 h-3" />
              <span>{formatMediaDate(asset.createdAt, true)}</span>
            </span>
            {asset.uploadedBy?.name && <span>by {asset.uploadedBy.name}</span>}
            {asset.isAIEnhanced && (
              <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 font-semibold">
                <Sparkles className="w-3 h-3" />
                <span>AI Enhanced</span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close viewer"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Image stage */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-3 sm:p-6">
        {hasPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous image"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          src={mediaFileUrl(asset)}
          alt={asset.caption || asset.originalName}
          className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
        />

        {hasNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label="Next image"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom bar: tags + actions */}
      <div className="px-3 sm:px-6 py-3 border-t border-white/10 space-y-2.5">
        {asset.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {asset.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200 text-[10px] font-semibold"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {asset.isAIEnhanced && asset.enhancementQuery && (
          <p className="text-[11px] text-slate-400 leading-snug">
            <span className="font-semibold text-violet-300">AI prompt:</span> {asset.enhancementQuery}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit details</span>
            </button>
          )}
          {onEnhance && (
            <button
              type="button"
              onClick={onEnhance}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 text-[11px] font-semibold transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Enhance with AI</span>
            </button>
          )}
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[11px] font-semibold transition-colors sm:ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
