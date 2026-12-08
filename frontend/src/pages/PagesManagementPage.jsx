import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Send,
  Undo2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Newspaper,
  ExternalLink,
  ArrowLeft,
  FileText,
  Globe,
  Calendar,
  Link2,
  Filter,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';
import PageFormPage from './PageFormPage';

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

function StatusBadge({ status }) {
  const published = status === 'published';
  return (
    <span
      className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
        published
          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      <span>{published ? 'Published' : 'Draft'}</span>
    </span>
  );
}

export default function PagesManagementPage() {
  // mode: 'list' | 'view' | 'form'
  const [mode, setMode] = useState('list');
  const [selectedPage, setSelectedPage] = useState(null);

  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: ITEMS_PER_PAGE,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({ published: 0, draft: 0 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState(null);

  const fetchPages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/pages', {
        params: { page: pageNum, limit: ITEMS_PER_PAGE, search, status: statusFilter },
      });
      setPages(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load pages.');
    } finally {
      setLoading(false);
    }
  }, [pageNum, search, statusFilter]);

  useEffect(() => {
    if (mode === 'list') fetchPages();
  }, [fetchPages, mode]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPageNum(1);
  };

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPageNum(1);
  };

  const openPageDetails = (page) => {
    setSelectedPage(page);
    setMode('view');
  };

  const openCreateForm = () => {
    setSelectedPage(null);
    setMode('form');
  };

  const openEditForm = (page) => {
    setSelectedPage(page);
    setMode('form');
  };

  const backToList = () => {
    setMode('list');
    setSelectedPage(null);
  };

  const handleSaved = (savedPage) => {
    if (savedPage) {
      setSelectedPage(savedPage);
      setMode('view');
    } else {
      backToList();
    }
    fetchPages();
  };

  const handleToggleStatus = async (page) => {
    if (!page?._id) return;
    setStatusBusyId(page._id);
    try {
      const action = page.status === 'published' ? 'unpublish' : 'publish';
      const res = await apiClient.put(`/api/pages/${page._id}/${action}`);
      toast.success(res.data?.message || 'Page status updated.');
      if (selectedPage?._id === page._id && res.data?.data) {
        setSelectedPage(res.data.data);
      }
      await fetchPages();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update the page status.');
    } finally {
      setStatusBusyId(null);
    }
  };

  const openLivePage = (page) => {
    if (page?.status !== 'published') {
      toast.warning('Publish this page first to view it on the storefront.');
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}#page/${page.slug}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/pages/${deleteTarget._id}`);
      toast.success(`"${deleteTarget.title}" deleted successfully.`);
      setDeleteTarget(null);
      if (mode === 'view' && selectedPage?._id === deleteTarget._id) {
        setSelectedPage(null);
        setMode('list');
      }
      await fetchPages();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete the page.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const rowActions = (page) => {
    const actions = [
      {
        label: 'View',
        icon: Eye,
        iconClass: 'text-slate-500',
        onClick: () => openPageDetails(page),
      },
      {
        label: 'Edit',
        icon: Edit,
        iconClass: 'text-sky-600 dark:text-sky-400',
        onClick: () => openEditForm(page),
      },
      {
        label: page.status === 'published' ? 'Unpublish' : 'Publish',
        icon: page.status === 'published' ? Undo2 : Send,
        iconClass:
          page.status === 'published'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-emerald-600 dark:text-emerald-400',
        onClick: () => handleToggleStatus(page),
      },
    ];

    if (page.status === 'published') {
      actions.push({
        label: 'Open Live Page',
        icon: ExternalLink,
        iconClass: 'text-indigo-600 dark:text-indigo-400',
        onClick: () => openLivePage(page),
      });
    }

    actions.push({
      label: 'Delete',
      icon: Trash2,
      danger: true,
      onClick: () => setDeleteTarget(page),
    });

    return actions;
  };

  // ==========================================================
  // CREATE / EDIT FORM (Separate view with Back navigation)
  // ==========================================================
  if (mode === 'form') {
    return (
      <PageFormPage
        pageId={selectedPage?._id || null}
        onBack={() => (selectedPage ? setMode('view') : backToList())}
        onSaved={handleSaved}
      />
    );
  }

  // ==========================================================
  // READ-ONLY DETAILS VIEW
  // ==========================================================
  if (mode === 'view' && selectedPage) {
    const page = selectedPage;
    return (
      <div className="space-y-4 max-w-5xl w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={backToList}
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Pages</span>
            </button>
            <h1 className="mt-1.5 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2 min-w-0">
              <Newspaper className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">{page.title}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditForm(page)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => handleToggleStatus(page)}
              disabled={statusBusyId === page._id}
              className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors disabled:opacity-50 ${
                page.status === 'published'
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {page.status === 'published' ? (
                <>
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Unpublish</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish</span>
                </>
              )}
            </button>
            {page.status === 'published' && (
              <button
                type="button"
                onClick={() => openLivePage(page)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Live</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteTarget(page)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {page.status !== 'published' && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 flex items-start space-x-2.5 text-xs text-amber-800 dark:text-amber-200">
            <FileText className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              This page is saved as a <span className="font-bold">draft</span>. Publish it to make it
              live on the storefront at <span className="font-mono font-semibold">#page/{page.slug}</span>.
            </p>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          {/* Metadata */}
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center space-x-2 min-w-0">
              <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Slug:</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                {page.slug}
              </span>
            </div>
            <div className="flex items-center space-x-2 min-w-0">
              <Globe className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Status:</span>
              <StatusBadge status={page.status} />
            </div>
            <div className="flex items-center space-x-2 min-w-0">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Created:</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {formatDate(page.createdAt, true)}
              </span>
            </div>
            <div className="flex items-center space-x-2 min-w-0">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Updated:</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {formatDate(page.updatedAt, true)}
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="p-4 sm:p-6">
            <div className="prose prose-slate dark:prose-invert max-w-none w-full min-w-0 text-xs sm:text-sm leading-relaxed overflow-hidden break-words [overflow-wrap:anywhere]">
              <div
                className="w-full min-w-0 break-words [overflow-wrap:anywhere] [&_*]:max-w-full [&_pre]:overflow-x-auto"
                dangerouslySetInnerHTML={{
                  __html: page.content || '<p class="text-slate-400">No content yet.</p>',
                }}
              />
            </div>
          </div>
        </div>

        <ConfirmDeleteModal
          isOpen={Boolean(deleteTarget)}
          title="Delete Page"
          message="Are you sure you want to permanently delete this page? Published content will be removed from the storefront immediately."
          itemName={deleteTarget ? `${deleteTarget.title} (#page/${deleteTarget.slug})` : ''}
          loading={deleting}
          onConfirm={handleDeleteConfirm}
          onClose={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  // ==========================================================
  // PAGINATED PAGES LIST
  // ==========================================================
  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:space-x-2 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={handleSearchChange}
              placeholder="Search pages by title or slug..."
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={statusFilter}
              onChange={handleStatusFilterChange}
              className="w-full sm:w-auto appearance-none bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 pl-8 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            >
              <option value="">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-bold shrink-0">
            <span className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
              {summary.published} Published
            </span>
            <span className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
              {summary.draft} Drafts
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Page</span>
        </button>
      </div>

      {/* Data Table Card */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-3 w-[60%] md:w-[36%]">Page</th>
                <th className="hidden md:table-cell px-3 py-3 md:w-[24%]">Slug</th>
                <th className="hidden md:table-cell px-3 py-3 md:w-[14%]">Status</th>
                <th className="hidden md:table-cell px-3 py-3 md:w-[16%]">Last Updated</th>
                <th className="px-2 sm:px-3 py-3 w-[12%] md:w-[10%] text-right">
                  <span className="hidden sm:inline">Actions</span>
                  <span className="sm:hidden sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-slate-400">
                    <div className="inline-flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Loading pages...</span>
                    </div>
                  </td>
                </tr>
              ) : pages.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-slate-400">
                    {search || statusFilter
                      ? 'No pages match the current search or filter.'
                      : 'No pages yet. Click "New Page" to create your first page.'}
                  </td>
                </tr>
              ) : (
                pages.map((page) => (
                  <tr
                    key={page._id}
                    onClick={() => openPageDetails(page)}
                    className="cursor-pointer even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <td className="px-3 py-3 min-w-0">
                      <div className="flex flex-col space-y-1 min-w-0">
                        <span
                          title={page.title}
                          className="font-bold text-slate-900 dark:text-white truncate"
                        >
                          {page.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="md:hidden">
                            <StatusBadge status={page.status} />
                          </span>
                          <span className="md:hidden inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold max-w-[160px] truncate">
                            /{page.slug}
                          </span>
                          <span className="md:hidden text-[10px] text-slate-400">
                            {formatDate(page.updatedAt)}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="hidden md:table-cell px-3 py-3 min-w-0">
                      <span
                        title={page.slug}
                        className="inline-block max-w-full truncate px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-mono"
                      >
                        {page.slug}
                      </span>
                    </td>

                    <td className="hidden md:table-cell px-3 py-3">
                      <StatusBadge status={page.status} />
                    </td>

                    <td className="hidden md:table-cell px-3 py-3 min-w-0">
                      <span className="text-slate-700 dark:text-slate-300 font-semibold truncate block">
                        {formatDate(page.updatedAt)}
                      </span>
                    </td>

                    <td
                      className="px-2 sm:px-3 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowActionsMenu actions={rowActions(page)} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {pages.length} of {pagination.total} pages ({ITEMS_PER_PAGE} per page)
          </span>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pageNum >= pagination.totalPages}
              onClick={() => setPageNum((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Page"
        message="Are you sure you want to permanently delete this page? Published content will be removed from the storefront immediately."
        itemName={deleteTarget ? `${deleteTarget.title} (#page/${deleteTarget.slug})` : ''}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
