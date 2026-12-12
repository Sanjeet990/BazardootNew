import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import RowActionsMenu from '../components/RowActionsMenu';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';

export default function AdminReturnsPage({ onOpenReturn }) {
  const { activeRole } = useAuth();
  // Support agents can browse returns & refund status read-only.
  const isReadOnly = activeRole === 'customer_support_agent';

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Returns Management',
      description: 'Review, approve, reject, and process customer product returns.',
      keywords: 'bazardoot, returns, refunds, replacements',
    });
  }, []);

  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [actionTarget, setActionTarget] = useState(null); // { ret, nextStatus }
  const [actionNote, setActionNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchReturns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/returns', {
        params: {
          page,
          limit: 15,
          search,
          status: statusFilter === 'all' ? '' : statusFilter,
        },
      });
      setReturns(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load returns.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchReturns();
  }, [fetchReturns]);

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    setUpdating(true);
    try {
      const res = await apiClient.patch(`/api/returns/${actionTarget.ret._id}/status`, {
        status: actionTarget.nextStatus,
        note: actionNote.trim(),
      });
      toast.success(res.data?.message || `Return ${actionTarget.nextStatus}.`);
      setActionTarget(null);
      setActionNote('');
      fetchReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update return status.');
    } finally {
      setUpdating(false);
    }
  };

  const statusBadge = (status) => {
    const map = {
      requested: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      approved: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      picked_up: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      received: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
      refunded: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      replaced: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400',
    };
    return map[status] || map.requested;
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search return #, order #, seller, reason..."
            className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
        >
          <option value="all">All Return Statuses</option>
          <option value="requested">Requested</option>
          <option value="approved">Approved</option>
          <option value="picked_up">Picked Up</option>
          <option value="received">Received</option>
          <option value="refunded">Refunded</option>
          <option value="replaced">Replaced</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Return & Order</th>
                <th className="py-3 px-4 hidden md:table-cell">Customer</th>
                <th className="py-3 px-4 hidden lg:table-cell">Seller & Reason</th>
                <th className="py-3 px-4 hidden sm:table-cell">Type & Refund</th>
                <th className="py-3 px-4 hidden md:table-cell">Status</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
                    Loading returns...
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RotateCcw className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No return requests found.
                  </td>
                </tr>
              ) : (
                returns.map((ret) => {
                  const rowActions = [
                    {
                      label: 'View',
                      icon: Eye,
                      onClick: () => onOpenReturn?.(ret._id),
                    },
                  ];
                  if (!isReadOnly && ret.status === 'requested') {
                    rowActions.push({
                      label: 'Approve',
                      icon: CheckCircle2,
                      iconClass: 'text-emerald-500',
                      onClick: () => {
                        setActionNote('Return request approved');
                        setActionTarget({ ret, nextStatus: 'approved' });
                      },
                    });
                    rowActions.push({
                      label: 'Reject',
                      icon: XCircle,
                      danger: true,
                      onClick: () => {
                        setActionNote('');
                        setActionTarget({ ret, nextStatus: 'rejected' });
                      },
                    });
                  }

                  return (
                    <tr
                      key={ret._id}
                      onClick={() => onOpenReturn?.(ret._id)}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-extrabold font-mono text-slate-900 dark:text-white">
                          {ret.returnNumber}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Order: {ret.orderNumber} • {ret.items?.length || 0} item(s)
                        </p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {ret.userId?.name || ret.pickupAddress?.fullName || 'Customer'}
                        </p>
                        <p className="text-[11px] text-slate-400">{ret.pickupAddress?.pincode}</p>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{ret.sellerName}</p>
                        <p className="text-[11px] text-slate-400 truncate max-w-[200px]">{ret.reason}</p>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell">
                        <p className="font-extrabold text-slate-900 dark:text-white">₹{ret.refundAmount}</p>
                        <p className="text-[11px] text-slate-400 uppercase">{ret.returnType}</p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${statusBadge(ret.status)}`}>
                          {ret.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-3 w-12 md:w-20 text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActionsMenu actions={rowActions} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{returns.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> returns
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {actionTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {actionTarget.nextStatus === 'approved' ? 'Approve Return' : 'Reject Return'} ({actionTarget.ret.returnNumber})
                </h3>
                <button
                  type="button"
                  onClick={() => setActionTarget(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Note to customer (optional)"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setActionTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={handleConfirmAction}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
                    actionTarget.nextStatus === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {updating ? 'Updating...' : actionTarget.nextStatus === 'approved' ? 'Approve' : 'Reject'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
