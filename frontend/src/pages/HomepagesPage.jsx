import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  LayoutTemplate,
  ArrowLeft,
  Globe,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  Power,
  Layers,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';
import HomepageFormPage from './HomepageFormPage';

const ITEMS_PER_PAGE = 15;

function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function ApprovalStatusBadge({ status }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'denied') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
        <XCircle className="w-3 h-3" />
        <span>Denied</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
      <Clock className="w-3 h-3" />
      <span>Pending Approval</span>
    </span>
  );
}

function ScopeLabel(item) {
  if (item.scope === 'district') return `${item.district}, ${item.state}`;
  if (item.scope === 'state') return item.state;
  return 'Global (All India)';
}

export default function HomepagesPage({ onPreviewHomepage }) {
  // mode: 'list' | 'view' | 'form'
  const [mode, setMode] = useState('list');
  const [selectedHomepage, setSelectedHomepage] = useState(null);

  const [homepages, setHomepages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: ITEMS_PER_PAGE,
    totalPages: 1,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const fetchHomepages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/homepages', {
        params: {
          page: pageNum,
          limit: ITEMS_PER_PAGE,
          search,
          scope: scopeFilter,
          status: statusFilter,
        },
      });
      setHomepages(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load homepages.');
    } finally {
      setLoading(false);
    }
  }, [pageNum, search, scopeFilter, statusFilter]);

  useEffect(() => {
    if (mode === 'list') fetchHomepages();
  }, [fetchHomepages, mode]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPageNum(1);
  };

  const handleOpenView = async (item) => {
    setSelectedHomepage(item);
    setMode('view');
    try {
      const res = await apiClient.get(`/api/homepages/${item._id}`);
      if (res.data?.data) setSelectedHomepage(res.data.data);
    } catch {
      // Keep summary item if detail fetch fails
    }
  };

  const handlePreview = (id) => {
    if (onPreviewHomepage) {
      onPreviewHomepage(id);
    } else {
      window.open(`/#home?previewHomepage=${id}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleToggleActive = async (item) => {
    setTogglingId(item._id);
    try {
      const res = await apiClient.patch(`/api/homepages/${item._id}/toggle-active`);
      toast.success(res.data?.message || 'Homepage status updated.');
      if (selectedHomepage?._id === item._id && res.data?.data) {
        setSelectedHomepage((prev) => ({ ...prev, isActive: res.data.data.isActive }));
      }
      fetchHomepages();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to toggle active status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/homepages/${deleteTarget._id}`);
      toast.success('Homepage deleted successfully.');
      setDeleteTarget(null);
      if (mode === 'view') {
        setSelectedHomepage(null);
        setMode('list');
      } else {
        fetchHomepages();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete homepage.');
    } finally {
      setDeleting(false);
    }
  };

  if (mode === 'form') {
    return (
      <HomepageFormPage
        homepage={selectedHomepage}
        onBack={() => {
          setSelectedHomepage(null);
          setMode('list');
        }}
        onSaved={() => {
          setSelectedHomepage(null);
          setMode('list');
          fetchHomepages();
        }}
        onPreview={handlePreview}
      />
    );
  }

  if (mode === 'view' && selectedHomepage) {
    const widgets = selectedHomepage.draftWidgets || [];
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedHomepage(null);
                setMode('list');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {selectedHomepage.title}
                </h2>
                <ApprovalStatusBadge status={selectedHomepage.status} />
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    selectedHomepage.isActive
                      ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {selectedHomepage.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Scope: <span className="font-semibold capitalize">{selectedHomepage.scope}</span> •{' '}
                {ScopeLabel(selectedHomepage)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePreview(selectedHomepage._id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Eye className="w-4 h-4" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              disabled={togglingId === selectedHomepage._id}
              onClick={() => handleToggleActive(selectedHomepage)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Power className="w-4 h-4" />
              <span>{selectedHomepage.isActive ? 'Deactivate' : 'Activate'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('form')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
            >
              <Edit className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(selectedHomepage)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Metadata & Review Note */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Created By</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              {selectedHomepage.createdBy?.name || '—'} ({selectedHomepage.creatorRole?.toUpperCase() || '—'})
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Last Updated</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatDate(selectedHomepage.updatedAt, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Last Published</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatDate(selectedHomepage.publishedAt, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Widgets Count</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              {widgets.length} widget{widgets.length === 1 ? '' : 's'}
            </p>
          </div>
          {selectedHomepage.reviewNote && (
            <div className="sm:col-span-2 lg:col-span-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] font-bold uppercase text-slate-400">Reviewer Note</p>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{selectedHomepage.reviewNote}</p>
            </div>
          )}
        </div>

        {/* Widgets Summary */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-500" />
            <span>Configured Widgets ({widgets.length})</span>
          </h3>
          {widgets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No widgets configured yet.</p>
          ) : (
            <div className="space-y-2">
              {widgets.map((w, idx) => (
                <div
                  key={w.id || idx}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white uppercase">
                        {w.type.replace('_', ' ')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {w.type === 'text' && (w.config?.text || 'Empty text')}
                        {w.type === 'banner' && (w.config?.altText || w.config?.mediaId || 'Banner image')}
                        {w.type === 'slider' && `${w.config?.slides?.length || 0} slide(s)`}
                        {(w.type === 'horizontal_list' || w.type === 'vertical_list') &&
                          `${w.config?.title || 'Untitled'} • ${w.config?.entityType || 'product'} (${
                            w.config?.itemIds?.length || 0
                          } selected, limit ${w.config?.limit || 8})`}
                        {w.type === 'sellers' &&
                          `${w.config?.title || 'Sellers'} • ${w.config?.itemIds?.length || 0} seller(s) selected, limit ${
                            w.config?.limit || 8
                          }`}
                        {w.type === 'hyperlink' && `${w.config?.text || 'Link'} → ${w.config?.url || ''}`}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ConfirmDeleteModal
          isOpen={Boolean(deleteTarget)}
          title="Delete Homepage"
          itemName={deleteTarget?.title}
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4">
      {/* Header & Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-sky-500" />
            <span>Homepage Management</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create and customize dynamic store homepages with widgets for Global, State, or District audiences.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedHomepage(null);
            setMode('form');
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Homepage</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search by title, state, or district..."
            className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={scopeFilter}
            onChange={(e) => {
              setScopeFilter(e.target.value);
              setPageNum(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">All Scopes</option>
            <option value="global">Global</option>
            <option value="state">State</option>
            <option value="district">District</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageNum(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending Approval</option>
            <option value="denied">Denied</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Homepage</th>
                <th className="py-3 px-4 hidden md:table-cell">Scope / Target</th>
                <th className="py-3 px-4 hidden md:table-cell">Status</th>
                <th className="py-3 px-4 hidden lg:table-cell">Widgets</th>
                <th className="py-3 px-4 hidden lg:table-cell">Updated</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <RefreshCw className="w-5 h-5 text-sky-500 animate-spin mx-auto" />
                  </td>
                </tr>
              ) : homepages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    No homepages found. Click &quot;Create Homepage&quot; to get started.
                  </td>
                </tr>
              ) : (
                homepages.map((item, idx) => (
                  <tr
                    key={item._id}
                    onClick={() => handleOpenView(item)}
                    className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 md:hidden">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            {item.scope === 'global' ? <Globe className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                            {ScopeLabel(item)}
                          </span>
                          <ApprovalStatusBadge status={item.status} />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {item.scope === 'global' ? (
                          <Globe className="w-3.5 h-3.5 text-sky-500" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                        )}
                        <span className="capitalize">{item.scope}:</span>
                        <span className="text-slate-500 dark:text-slate-400">{ScopeLabel(item)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <div className="flex items-center gap-1.5">
                        <ApprovalStatusBadge status={item.status} />
                        {!item.isActive && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                            Inactive
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-600 dark:text-slate-400">
                      {(item.draftWidgets || []).length} widget(s)
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(item.updatedAt)}
                    </td>
                    <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowActionsMenu
                        rowIndex={idx}
                        totalRows={homepages.length}
                        actions={[
                          {
                            label: 'Preview',
                            icon: Eye,
                            onClick: () => handlePreview(item._id),
                          },
                          {
                            label: 'View Details',
                            icon: LayoutTemplate,
                            onClick: () => handleOpenView(item),
                          },
                          {
                            label: 'Edit',
                            icon: Edit,
                            onClick: () => {
                              setSelectedHomepage(item);
                              setMode('form');
                            },
                          },
                          {
                            label: 'Delete',
                            icon: Trash2,
                            danger: true,
                            onClick: () => setDeleteTarget(item),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPageNum((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Homepage"
        itemName={deleteTarget?.title}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
