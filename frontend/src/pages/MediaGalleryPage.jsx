import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Images,
  Upload,
  Search,
  RefreshCw,
  X,
  Sparkles,
  Trash2,
  Pencil,
  Download,
  Eye,
  Wand2,
  Tag,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ImageOff,
  Plus,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import {
  mediaFileUrl,
  triggerMediaDownload,
  formatBytes,
  formatMediaDate,
} from '../utils/media';
import RowActionsMenu from '../components/RowActionsMenu';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import MediaViewer from '../components/MediaViewer';
import MediaEnhanceModal from '../components/MediaEnhanceModal';
import MediaUploadPage from './MediaUploadPage';
import MediaEditPage from './MediaEditPage';
import { useAuth } from '../atoms/authAtom';

const ITEMS_PER_PAGE = 15;

export default function MediaGalleryPage() {
  const { activeRole } = useAuth();

  // Managers (super admin / admin / customer support manager) can see and
  // manage every image uploaded by any user. Everyone else only gets their
  // own uploads back from the API and manages those.
  const canManageAllMedia = Boolean(
    ['super_admin', 'admin', 'customer_support_manager'].includes(activeRole)
  );

  // mode: 'list' | 'upload' | 'edit'
  const [mode, setMode] = useState('list');
  const [editAsset, setEditAsset] = useState(null);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: ITEMS_PER_PAGE, totalPages: 1 });
  const [summary, setSummary] = useState({ total: 0, filtered: 0, enhanced: 0, storageBytes: 0 });
  const [tagList, setTagList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [viewScope, setViewScope] = useState('all'); // 'all' | 'my'
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [activeTag, setActiveTag] = useState('');
  const [page, setPage] = useState(1);

  const [viewerAsset, setViewerAsset] = useState(null);
  const [enhanceTarget, setEnhanceTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const debounceRef = useRef(null);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  const fetchGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/media', {
        params: {
          page,
          limit: ITEMS_PER_PAGE,
          search,
          source: sourceFilter,
          tag: activeTag,
          scope: viewScope,
        },
      });
      const data = res.data?.data || {};
      setItems(data.items || []);
      setTagList(data.tags || []);
      if (data.summary) setSummary(data.summary);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load the media gallery.');
    } finally {
      setLoading(false);
    }
  }, [page, search, sourceFilter, activeTag, viewScope]);

  useEffect(() => {
    if (mode === 'list') fetchGallery();
  }, [fetchGallery, mode]);

  const viewerIndex = useMemo(
    () => (viewerAsset ? items.findIndex((item) => item._id === viewerAsset._id) : -1),
    [items, viewerAsset]
  );

  const openViewer = (asset) => setViewerAsset(asset);

  const handlePrev = () => {
    if (viewerIndex > 0) setViewerAsset(items[viewerIndex - 1]);
  };
  const handleNext = () => {
    if (viewerIndex >= 0 && viewerIndex < items.length - 1) setViewerAsset(items[viewerIndex + 1]);
  };

  const openEdit = (asset) => {
    setEditAsset(asset);
    setMode('edit');
  };

  const handleEditSaved = (updated) => {
    if (updated?._id) {
      setItems((prev) => prev.map((item) => (item._id === updated._id ? { ...item, ...updated } : item)));
      setViewerAsset((prev) => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
    }
    setEditAsset(null);
    setMode('list');
  };

  const handleUploadComplete = () => {
    setMode('list');
    if (page !== 1) {
      setPage(1);
    } else {
      fetchGallery();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/media/${deleteTarget._id}`);
      toast.success('Image deleted from the gallery.');
      if (viewerAsset?._id === deleteTarget._id) setViewerAsset(null);
      setDeleteTarget(null);

      if (items.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        fetchGallery();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete the image.');
    } finally {
      setDeleting(false);
    }
  };

  const handleEnhanceComplete = (enhanced) => {
    setEnhanceTarget(null);
    fetchGallery();
    if (enhanced) setViewerAsset(enhanced);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setSourceFilter('');
    setActiveTag('');
    setPage(1);
  };

  const hasFilters = Boolean(searchInput || sourceFilter || activeTag);

  /* ------------------------------------------------------------------ */
  /* Sub-pages (dedicated pages, not modals)                            */
  /* ------------------------------------------------------------------ */

  if (mode === 'upload') {
    return <MediaUploadPage onBack={() => setMode('list')} onUploaded={handleUploadComplete} />;
  }

  if (mode === 'edit' && editAsset) {
    return (
      <MediaEditPage
        asset={editAsset}
        onBack={() => {
          setEditAsset(null);
          setMode('list');
        }}
        onSaved={handleEditSaved}
      />
    );
  }

  /* ------------------------------------------------------------------ */
  /* Gallery list                                                       */
  /* ------------------------------------------------------------------ */

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
            <Images className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Media Gallery</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {viewScope === 'my' ? 'My uploads' : 'All accessible images'} · {summary.total || 0} image{(summary.total || 0) === 1 ? '' : 's'} · {summary.enhanced || 0} AI enhanced · {formatBytes(summary.storageBytes)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMode('upload')}
          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Images</span>
        </button>
      </div>

      {/* Scope tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 w-fit">
        {[
          { id: 'all', label: 'All' },
          { id: 'my', label: 'My Uploads' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setViewScope(tab.id);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewScope === tab.id
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-sm border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search captions, tags or file names…"
            className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="flex-1 sm:flex-initial bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none"
          >
            <option value="">All types</option>
            <option value="upload">Uploads</option>
            <option value="ai">AI generated</option>
          </select>

          <button
            type="button"
            onClick={() => fetchGallery()}
            disabled={loading}
            aria-label="Refresh gallery"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center space-x-1 px-2.5 py-2 rounded-xl text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Tag chips */}
      {tagList.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
          <span className="inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0 pr-1">
            <Tag className="w-3 h-3" />
            <span>Tags</span>
          </span>
          {tagList.map(({ tag, count }) => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setActiveTag(active ? '' : tag);
                  setPage(1);
                }}
                className={`shrink-0 inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:text-sky-700 dark:hover:text-sky-300'
                }`}
              >
                <span>#{tag}</span>
                <span className={active ? 'text-sky-100' : 'text-slate-400 dark:text-slate-500'}>{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Grid */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 sm:p-3">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-square rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-14 px-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
              <ImageOff className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {hasFilters ? 'No images match your filters' : canManageAllMedia ? 'Your media gallery is empty' : 'No images you uploaded yet'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
              {hasFilters
                ? 'Try a different search term, tag or source filter.'
                : canManageAllMedia
                  ? 'Upload product shots, banners and creative assets. Add captions and tags so they are easy to find later.'
                  : 'Upload product shots, banners and creative assets from this workspace. Add captions and tags so they are easy to find later.'}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMode('upload')}
                className="mt-3 inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Upload your first images</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {items.map((asset) => (
              <div
                key={asset._id}
                className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => openViewer(asset)}
                  className="relative aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-800 text-left native-tap"
                  aria-label={`View ${asset.caption || asset.originalName}`}
                >
                  <img
                    src={mediaFileUrl(asset)}
                    alt={asset.caption || asset.originalName}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <span className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <span className="absolute bottom-1.5 left-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-semibold text-white truncate">
                    <span className="inline-flex items-center space-x-1">
                      <Eye className="w-3 h-3" />
                      <span>Click to view</span>
                    </span>
                  </span>
                  {asset.isAIEnhanced && (
                    <span className="absolute top-1.5 left-1.5 inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-md bg-violet-600/90 text-white text-[9px] font-bold backdrop-blur">
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>AI</span>
                    </span>
                  )}
                </button>

                {/* Row actions (kept independent of the card click) */}
                <div className="absolute top-1 right-1">
                  <div className="rounded-lg bg-white/85 dark:bg-slate-900/85 border border-white/40 dark:border-slate-700/60 shadow-sm">
                    <RowActionsMenu
                      actions={[
                        { label: 'View', icon: Eye, onClick: () => openViewer(asset) },
                        ...(asset.canManage === false
                          ? []
                          : [{ label: 'Edit tags', icon: Pencil, onClick: () => openEdit(asset) }]),
                        ...(asset.canManage === false
                          ? []
                          : [
                              {
                                label: 'Enhance with AI',
                                icon: Wand2,
                                iconClass: 'text-violet-600 dark:text-violet-400',
                                onClick: () => setEnhanceTarget(asset),
                              },
                            ]),
                        {
                          label: 'Download',
                          icon: Download,
                          onClick: () => triggerMediaDownload(asset),
                        },
                        ...(asset.canManage === false
                          ? []
                          : [
                              {
                                label: 'Delete',
                                icon: Trash2,
                                danger: true,
                                onClick: () => setDeleteTarget(asset),
                              },
                            ]),
                      ]}
                    />
                  </div>
                </div>

                <div className="p-2 min-w-0">
                  {canManageAllMedia && asset.uploadedBy?.name && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate" title={`Uploaded by ${asset.uploadedBy.name}`}>
                      {asset.uploadedBy.name}
                    </p>
                  )}
                  <p
                    className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate"
                    title={asset.caption || asset.originalName}
                  >
                    {asset.caption || asset.originalName}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <span className="min-w-0 truncate text-[9.5px] text-slate-500 dark:text-slate-400">
                      {asset.tags?.length > 0
                        ? asset.tags.slice(0, 3).map((t) => `#${t}`).join(' ')
                        : formatMediaDate(asset.createdAt)}
                    </span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 shrink-0">
                      {formatBytes(asset.size)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          <span>
            {items.length > 0
              ? `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(
                  (pagination.page - 1) * pagination.limit + items.length,
                  pagination.total
                )} of ${pagination.total}`
              : 'No images'}
          </span>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Viewer overlay */}
      <MediaViewer
        asset={viewerAsset}
        onClose={() => setViewerAsset(null)}
        onPrev={handlePrev}
        onNext={handleNext}
        hasPrev={viewerIndex > 0}
        hasNext={viewerIndex >= 0 && viewerIndex < items.length - 1}
        onEdit={
          viewerAsset && viewerAsset.canManage !== false
            ? () => {
                const target = viewerAsset;
                setViewerAsset(null);
                openEdit(target);
              }
            : undefined
        }
        onDelete={
          viewerAsset && viewerAsset.canManage !== false ? () => setDeleteTarget(viewerAsset) : undefined
        }
        onEnhance={
          viewerAsset && viewerAsset.canManage !== false ? () => setEnhanceTarget(viewerAsset) : undefined
        }
        onDownload={viewerAsset ? () => triggerMediaDownload(viewerAsset) : undefined}
      />

      {/* Enhance with AI modal */}
      {enhanceTarget && (
        <MediaEnhanceModal
          asset={enhanceTarget}
          onClose={() => setEnhanceTarget(null)}
          onComplete={handleEnhanceComplete}
        />
      )}

      {/* Delete confirmation */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Image"
        message={
          deleteTarget?.isAIEnhanced
            ? 'This AI enhanced image will be permanently deleted from the gallery. The original (if any) is not affected.'
            : 'This image will be permanently removed from the gallery and server storage.'
        }
        itemName={deleteTarget?.caption || deleteTarget?.originalName}
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />

      {/* Loading hint for background refreshes */}
      {loading && items.length > 0 && (
        <div className="flex items-center justify-center space-x-2 text-[11px] text-slate-400">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
          <span>Refreshing gallery…</span>
        </div>
      )}
    </div>
  );
}
