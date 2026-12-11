import { useState, useEffect, useRef } from 'react';
import { ImagePlus, Check, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

/**
 * Reusable Media Image Picker (Cover Image / Gallery Selection).
 * - Lets the user pick an existing image from the media gallery (grid of thumbnails).
 * - Or upload a new image directly (uploads to the gallery and returns the new asset id).
 * - The selected value is the media asset id, consumed by parent forms via `onChange`.
 */
export default function MediaImagePicker({ value, onChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadGallery() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/media', { params: { page: 1, limit: 60 } });
        if (!active) return;
        setItems(res.data?.data?.items || []);
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load media gallery.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadGallery();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('files', file);
      const res = await apiClient.post('/api/media', formData);
      const created = res.data?.data || [];
      const asset = created[0];
      if (asset?._id) {
        setItems((prev) => {
          const next = Array.isArray(prev) ? prev.filter((it) => it?._id !== asset._id) : [];
          return [asset, ...next];
        });
        onChange(asset._id);
        toast.success('Image uploaded to gallery successfully.');
      } else {
        toast.error('Image uploaded, but the asset could not be resolved.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const selectedItem = items.find((it) => it._id === value) || null;

  return (
    <div className="space-y-3">
      {/* Selected image preview */}
      {selectedItem ? (
        <div className="relative p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center space-x-3">
          <img
            src={selectedItem.url}
            alt={selectedItem.originalName}
            className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {selectedItem.originalName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Selected from media gallery
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange('')}
            className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[11px] font-bold hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700 text-center">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            No cover image selected.
          </p>
        </div>
      )}

      {/* Gallery grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Media Gallery
          </p>
          <button
            type="button"
            onClick={handleUploadClick}
            disabled={uploading}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {uploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
            <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6 text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin text-sky-500" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-[11px] text-slate-400 text-center py-4">
            No images found in the media gallery yet.
          </p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {items.map((item) => {
              const isSelected = item._id === value;
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => onChange(item._id)}
                  className={`relative group rounded-xl overflow-hidden border-2 transition-all ${
                    isSelected
                      ? 'border-sky-500 ring-2 ring-sky-500/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-600'
                  }`}
                  aria-label={`Select image ${item.originalName}`}
                >
                  <img
                    src={item.url}
                    alt={item.originalName}
                    className="w-full h-20 object-cover bg-slate-100 dark:bg-slate-800"
                  />
                  {isSelected && (
                    <span className="absolute inset-0 bg-sky-600/20 flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full bg-sky-600 text-white flex items-center justify-center">
                        <Check className="w-4 h-4" />
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
          data-testid="media-image-upload-input"
        />
      </div>
    </div>
  );
}
