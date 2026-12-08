import { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  UploadCloud,
  ImagePlus,
  X,
  Loader2,
  Tag,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { formatBytes } from '../utils/media';

const MAX_FILES = 20;

let itemKeySeed = 0;

export default function MediaUploadPage({ onBack, onUploaded }) {
  const [items, setItems] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef(null);
  const itemsRef = useRef([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Revoke object URLs when leaving the page.
  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    []
  );

  const addFiles = useCallback((fileList) => {
    const incoming = Array.from(fileList || []).filter((file) =>
      String(file.type || '').startsWith('image/')
    );
    if (incoming.length === 0) {
      toast.warning('Only image files (JPG, PNG, WEBP, GIF, AVIF) can be uploaded.');
      return;
    }

    setItems((prev) => {
      const room = MAX_FILES - prev.length;
      if (room <= 0) {
        toast.warning(`You can upload a maximum of ${MAX_FILES} images at a time.`);
        return prev;
      }
      const rejected = incoming.length > room ? incoming.length - room : 0;
      if (rejected > 0) {
        toast.warning(`Only ${room} more image(s) could be added (limit ${MAX_FILES}).`);
      }
      const next = incoming.slice(0, room).map((file) => ({
        key: `media-item-${itemKeySeed++}`,
        file,
        preview: URL.createObjectURL(file),
        caption: '',
        tags: '',
      }));
      return [...prev, ...next];
    });
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    addFiles(e.dataTransfer.files);
  };

  const removeItem = (key) => {
    setItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((item) => item.key !== key);
    });
  };

  const updateItem = (key, field, value) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
  };

  const handleUpload = async () => {
    if (items.length === 0) return;
    setUploading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      const meta = [];
      items.forEach((item) => {
        formData.append('files', item.file, item.file.name);
        meta.push({ caption: item.caption, tags: item.tags });
      });
      formData.append('meta', JSON.stringify(meta));

      const res = await apiClient.post('/api/media', formData, {
        timeout: 180000,
        onUploadProgress: (event) => {
          if (!event.total) return;
          setProgress(Math.min(99, Math.round((event.loaded * 100) / event.total)));
        },
      });

      setProgress(100);
      const created = res.data?.data || [];
      toast.success(
        res.data?.message || `${created.length} image${created.length === 1 ? '' : 's'} uploaded.`
      );
      items.forEach((item) => URL.revokeObjectURL(item.preview));
      setItems([]);
      onUploaded?.(created);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload images.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 space-y-4">
      {/* Page Header */}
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
              Upload Images
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              Add one or many images. Captions and tags make the gallery searchable.
            </p>
          </div>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragActive(false);
        }}
        onDrop={(e) => {
          if (!uploading) handleDrop(e);
        }}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) inputRef.current?.click();
        }}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
          dragActive
            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-400 dark:hover:border-sky-700'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
          <UploadCloud className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          Drag &amp; drop images here, or click to browse
        </p>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1">
          JPG, PNG, WEBP, GIF, AVIF · up to 15 MB each · max {MAX_FILES} files at once
        </p>
      </div>

      {/* Selected files */}
      {items.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Selected images ({items.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                items.forEach((item) => URL.revokeObjectURL(item.preview));
                setItems([]);
              }}
              disabled={uploading}
              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
            >
              Clear all
            </button>
          </div>

          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex flex-col sm:flex-row gap-3 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <div className="relative w-full sm:w-20 h-32 sm:h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                  <img
                    src={item.preview}
                    alt={item.file.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className="text-xs font-semibold text-slate-900 dark:text-white truncate"
                        title={item.file.name}
                      >
                        {item.file.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {formatBytes(item.file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      disabled={uploading}
                      aria-label={`Remove ${item.file.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={item.caption}
                      onChange={(e) => updateItem(item.key, 'caption', e.target.value)}
                      placeholder="Caption (optional)"
                      disabled={uploading}
                      className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                    <div className="relative">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={item.tags}
                        onChange={(e) => updateItem(item.key, 'tags', e.target.value)}
                        placeholder="Tags, comma separated"
                        disabled={uploading}
                        className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || items.length >= MAX_FILES}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Add more images</span>
          </button>
        </div>
      )}

      {/* Sticky action bar */}
      <div className="sticky bottom-0 -mx-0.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 pt-3 pb-1 mt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-2">
          <ImageIcon className="w-4 h-4" />
          <span>
            {items.length} image{items.length === 1 ? '' : 's'} ready
          </span>
          {uploading && <span className="font-semibold text-sky-600 dark:text-sky-400">{progress}%</span>}
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onBack}
            disabled={uploading}
            className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || items.length === 0}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading…</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                <span>Upload {items.length || ''}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {uploading && (
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <p className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center space-x-1">
        <Trash2 className="w-3 h-3" />
        <span>Files stay in the gallery until you delete them.</span>
      </p>
    </div>
  );
}
