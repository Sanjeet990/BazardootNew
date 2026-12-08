import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  MapPin,
  X,
  ClipboardCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import RowActionsMenu from '../components/RowActionsMenu';

const ITEMS_PER_PAGE = 15;

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }) {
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
      <span>Pending</span>
    </span>
  );
}

function ReviewActionModal({ isOpen, actionType, item, loading, onConfirm, onClose }) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) setNote('');
  }, [isOpen]);

  if (!isOpen || !item) return null;

  const isApprove = actionType === 'approve';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${
              isApprove
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
            }`}
          >
            {isApprove ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {isApprove ? 'Approve Homepage Request' : 'Deny Homepage Request'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isApprove
              ? 'Approving will immediately activate and serve this homepage to customers in its target region, and notify the creator.'
              : 'Denying will reject these changes and notify the creator.'}
          </p>
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
            {item.title} ({item.scope === 'district' ? `${item.district}, ${item.state}` : item.state})
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isApprove ? 'Approval Note (Optional)' : 'Reason for Denial (Optional)'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isApprove ? 'e.g., Looks great, approved for launch.' : 'e.g., Please update banner resolution.'
            }
            className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm(note)}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-50 ${
              isApprove ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {loading ? 'Processing...' : isApprove ? 'Confirm Approve' : 'Confirm Deny'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function HomepageRequestsPage({ onPreviewHomepage }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [scopeFilter, setScopeFilter] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: ITEMS_PER_PAGE,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({ pending: 0, approved: 0, denied: 0 });

  const [reviewModal, setReviewModal] = useState({ open: false, action: 'approve', item: null });
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/homepages/requests', {
        params: {
          page: pageNum,
          limit: ITEMS_PER_PAGE,
          search,
          status: statusFilter,
          scope: scopeFilter,
        },
      });
      setRequests(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load homepage requests.');
    } finally {
      setLoading(false);
    }
  }, [pageNum, search, statusFilter, scopeFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handlePreview = (id) => {
    if (onPreviewHomepage) {
      onPreviewHomepage(id);
    } else {
      window.open(`/#home?previewHomepage=${id}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleConfirmReview = async (note) => {
    if (!reviewModal.item) return;
    setSubmittingReview(true);
    try {
      const endpoint =
        reviewModal.action === 'approve'
          ? `/api/homepages/${reviewModal.item._id}/approve`
          : `/api/homepages/${reviewModal.item._id}/deny`;
      const res = await apiClient.patch(endpoint, { note });
      toast.success(res.data?.message || 'Request processed.');
      setReviewModal({ open: false, action: 'approve', item: null });
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process request.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-sky-500" />
            <span>Homepage Approval Requests</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Review, preview, approve, or deny regional homepages submitted by SPMs and DPMs.
          </p>
        </div>

        {/* Summary pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold">
            Pending: {summary.pending}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            Approved: {summary.approved}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold">
            Denied: {summary.denied}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageNum(1);
            }}
            placeholder="Search by title, state, or district..."
            className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageNum(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="denied">Denied</option>
            <option value="all">All Requests</option>
          </select>

          <select
            value={scopeFilter}
            onChange={(e) => {
              setScopeFilter(e.target.value);
              setPageNum(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">All Scopes</option>
            <option value="state">State (SPM)</option>
            <option value="district">District (DPM)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Request</th>
                <th className="py-3 px-4 hidden md:table-cell">Submitted By</th>
                <th className="py-3 px-4 hidden md:table-cell">Target Region</th>
                <th className="py-3 px-4 hidden lg:table-cell">Status</th>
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
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    No homepage requests found.
                  </td>
                </tr>
              ) : (
                requests.map((item, idx) => (
                  <tr
                    key={item._id}
                    onClick={() => handlePreview(item._id)}
                    className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 md:hidden">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {item.createdBy?.name || '—'} •{' '}
                          {item.scope === 'district' ? `${item.district}, ${item.state}` : item.state}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {item.createdBy?.name || '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">
                        {item.creatorRole || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                        <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>
                          {item.scope === 'district' ? `${item.district}, ${item.state}` : item.state}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(item.updatedAt)}
                    </td>
                    <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowActionsMenu
                        rowIndex={idx}
                        totalRows={requests.length}
                        actions={[
                          {
                            label: 'Preview',
                            icon: Eye,
                            onClick: () => handlePreview(item._id),
                          },
                          {
                            label: 'Approve',
                            icon: CheckCircle2,
                            onClick: () => setReviewModal({ open: true, action: 'approve', item }),
                          },
                          {
                            label: 'Deny',
                            icon: XCircle,
                            danger: true,
                            onClick: () => setReviewModal({ open: true, action: 'deny', item }),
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

      <ReviewActionModal
        isOpen={reviewModal.open}
        actionType={reviewModal.action}
        item={reviewModal.item}
        loading={submittingReview}
        onConfirm={handleConfirmReview}
        onClose={() => setReviewModal({ open: false, action: 'approve', item: null })}
      />
    </div>
  );
}
