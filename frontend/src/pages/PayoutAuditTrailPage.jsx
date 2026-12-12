import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

const ACTION_BADGE = {
  entry_created: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  entry_cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  entry_paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  entry_released: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  payout_released: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  payout_cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  payout_recovery: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
  payout_adjustment: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
  recovery_received: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  return_adjustment: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
  return_recovery: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
  order_delivered: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  eligibility_sweep: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  dispatch_eligibility_sweep: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  partner_payout: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
};

export default function PayoutAuditTrailPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const fetchTrail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payouts/audit', {
        params: { search, page, limit: 15 },
      });
      setItems(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load audit trail.');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(fetchTrail, 200);
    return () => clearTimeout(t);
  }, [fetchTrail]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Payout Audit Trail',
      description: 'Append-only audit log for the partner payout system.',
      keywords: 'bazardoot, payout audit trail, compliance log',
    });
  }, []);

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Payout Audit Trail
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Immutable log of every payout lifecycle event (create, release, cancel, adjust, recover, settle).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchTrail}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 self-start md:self-auto"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search action, order number, message..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Message</th>
                <th className="py-3 px-4">Order / Entry</th>
                <th className="py-3 px-4 hidden md:table-cell">Payee / Actor</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 hidden lg:table-cell">At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    Loading audit trail...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No audit events yet.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const badgeClass = ACTION_BADGE[row.action] || 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300';
                  return (
                    <tr
                      key={row._id}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${badgeClass}`}>
                          {String(row.action || '').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200 max-w-xs line-clamp-2">
                        {row.message || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] text-slate-900 dark:text-white truncate">
                          {row.orderNumber || row.entryId || '—'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {row.payeeRole || row.entryType || 'system'}
                        </p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{row.actorRole || 'system'}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">
                        {Number(row.amount || 0) !== 0 ? `₹${Number(row.amount || 0).toFixed(2)}` : '—'}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-[10px] text-slate-400">
                        {row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '—'}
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
            Showing <strong className="text-slate-800 dark:text-slate-200">{items.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{total}</strong> events
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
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
    </div>
  );
}
