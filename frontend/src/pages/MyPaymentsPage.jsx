import { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  Hourglass,
  XCircle,
  Eye,
  ArrowRight,
  Download,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';

const STATUS_META = {
  in_progress: {
    label: 'In Progress',
    icon: Hourglass,
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  processing: {
    label: 'Processing',
    icon: Clock,
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  paid: {
    label: 'Paid',
    icon: CheckCircle2,
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  cancelled: {
    label: 'Cancelled',
    icon: XCircle,
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

const ROLE_LABEL = {
  seller: 'Seller',
  franchise: 'Franchise',
  delivery_partner: 'Delivery Partner',
};

export default function MyPaymentsPage({ onOpenPayout }) {
  const { activeRole } = useAuth();
  const roleLabel = ROLE_LABEL[activeRole] || 'Partner';

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - My Payments`,
      description: `Track your ${roleLabel.toLowerCase()} payouts, commissions and settlement status on Bazardoot.`,
      keywords: 'bazardoot, my payments, payouts, commission, settlement',
    });
  }, [roleLabel]);

  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({
    inProgressTotal: 0,
    inProgressCount: 0,
    processingTotal: 0,
    processingCount: 0,
    paidTotal: 0,
    paidCount: 0,
    cancelledTotal: 0,
    cancelledCount: 0,
    recoveryDueTotal: 0,
    recoveryDueCount: 0,
    recoverySettledTotal: 0,
    recoverySettledCount: 0,
    lifetimeTotal: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payouts/my', {
        params: {
          role: activeRole,
          status: statusFilter,
          search: search.trim(),
          page,
          limit: 15,
        },
      });
      setEntries(res.data?.data || []);
      if (res.data?.summary) setSummary(res.data.summary);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load your payments.');
    } finally {
      setLoading(false);
    }
  }, [activeRole, statusFilter, search, page]);

  useEffect(() => {
    const t = setTimeout(fetchPayments, 200);
    return () => clearTimeout(t);
  }, [fetchPayments]);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await apiClient.get('/api/payouts/export', {
        params: {
          format,
          payeeRole: activeRole,
          status: statusFilter,
          search: search.trim(),
          range: 'this_fy',
        },
        responseType: 'blob',
      });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `my-payments.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Payment report downloaded.');
    } catch {
      toast.error('Failed to download payment report.');
    } finally {
      setExporting(false);
    }
  };

  const hasRecoveries = summary.recoveryDueCount > 0 || summary.recoverySettledCount > 0;

  const cards = [
    {
      key: 'in_progress',
      label: 'In Progress',
      value: summary.inProgressTotal,
      count: summary.inProgressCount,
      tone: 'text-sky-600 dark:text-sky-400',
      bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200/70 dark:border-sky-900/60',
      icon: Hourglass,
    },
    {
      key: 'processing',
      label: 'Processing',
      value: summary.processingTotal,
      count: summary.processingCount,
      tone: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/70 dark:border-amber-900/60',
      icon: Clock,
    },
    {
      key: 'paid',
      label: 'Paid',
      value: summary.paidTotal,
      count: summary.paidCount,
      tone: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-900/60',
      icon: CheckCircle2,
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      value: summary.cancelledTotal,
      count: summary.cancelledCount,
      tone: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200/70 dark:border-rose-900/60',
      icon: XCircle,
    },
  ];

  if (hasRecoveries) {
    cards.push({
      key: 'recovery',
      label: 'Return Recoveries',
      value: summary.recoveryDueTotal,
      count: summary.recoveryDueCount,
      tone: 'text-fuchsia-600 dark:text-fuchsia-400',
      bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/40 border-fuchsia-200/70 dark:border-fuchsia-900/60',
      icon: RotateCcw,
      hint:
        summary.recoverySettledCount > 0
          ? `${summary.recoverySettledCount} settled (₹${Number(summary.recoverySettledTotal || 0).toFixed(2)})`
          : 'Owed back to the platform',
    });
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              My Payments
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {roleLabel} payout history — every order appears here and becomes payable after delivery and the return window.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">XLSX</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF</span>
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className={`grid grid-cols-2 gap-3 ${hasRecoveries ? 'md:grid-cols-3 lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} className={`rounded-2xl border ${card.bg} p-4 space-y-1`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.tone}`} />
              </div>
              <div className={`text-xl font-extrabold ${card.tone}`}>
                ₹{Number(card.value || 0).toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {card.hint || `${card.count || 0} order${card.count === 1 ? '' : 's'}`}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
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
            placeholder="Search order number or payment reference..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="in_progress">In Progress</option>
          <option value="processing">Processing</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <button
          type="button"
          onClick={fetchPayments}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 self-start md:self-auto"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Order / Payout</th>
                <th className="py-3 px-4 hidden md:table-cell">Commission Split</th>
                <th className="py-3 px-4 hidden sm:table-cell">Status</th>
                <th className="py-3 px-4 hidden lg:table-cell">Reference</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    Loading your payments...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No payments yet. Orders appear here as soon as they are placed.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isRecovery = entry.direction === 'to_receive';
                  const baseMeta = STATUS_META[entry.status] || STATUS_META.in_progress;
                  const meta = isRecovery
                    ? {
                        ...baseMeta,
                        label:
                          entry.status === 'paid'
                            ? 'Recovery Settled'
                            : entry.status === 'cancelled'
                              ? 'Recovery Cancelled'
                              : 'Recovery Due',
                        badge:
                          entry.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
                      }
                    : baseMeta;
                  const Icon = meta.icon;
                  const breakdown = entry.breakdown || {};
                  const commission = breakdown.commission || {};
                  const recovery = breakdown.recovery || {};
                  return (
                    <tr
                      key={entry._id}
                      onClick={() => onOpenPayout?.(entry._id)}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold font-mono text-slate-900 dark:text-white">
                            {entry.orderNumber || '—'}
                          </span>
                          <span
                            className={`font-bold ${
                              isRecovery
                                ? 'text-fuchsia-700 dark:text-fuchsia-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {isRecovery ? 'Due ₹' : '₹'}
                            {Number(entry.amount || 0).toFixed(2)}
                          </span>
                          {isRecovery && (
                            <span className="px-1.5 py-0.5 rounded-md bg-fuchsia-100 dark:bg-fuchsia-950/60 text-fuchsia-700 dark:text-fuchsia-300 text-[10px] font-bold uppercase">
                              Return
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {new Date(entry.createdAt).toLocaleDateString('en-IN')}
                          {entry.paidAt
                            ? ` • ${isRecovery ? 'Settled' : 'Paid'} ${new Date(entry.paidAt).toLocaleDateString('en-IN')}`
                            : ''}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 sm:hidden">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {entry.referenceNumber && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              Ref: {entry.referenceNumber}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        {isRecovery ? (
                          <>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="font-semibold">Return:</span>{' '}
                              {recovery.returnNumber || entry.reason || '—'}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="font-semibold">Goods refund:</span> ₹
                              {Number(recovery.refundAmount || 0).toFixed(2)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Shipping penalty: ₹{Number(recovery.shippingPenalty || 0).toFixed(2)}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="font-semibold">Order value:</span> ₹
                              {Number(breakdown.netGoods || 0).toFixed(2)}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="font-semibold">Commission:</span>{' '}
                              {commission.type === 'percent'
                                ? `${commission.value}% (₹${Number(commission.amount || 0).toFixed(2)})`
                                : `₹${Number(commission.amount || commission.value || 0).toFixed(2)}`}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              GST: ₹{Number(breakdown.gstAmount || 0).toFixed(2)}
                            </div>
                          </>
                        )}
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${meta.badge}`}>
                          <Icon className="w-3 h-3" />
                          <span>{meta.label}</span>
                        </span>
                        <p className="text-[10px] text-slate-400 mt-1">
                          {isRecovery
                            ? entry.status === 'paid'
                              ? 'Recovered from your account'
                              : 'Return on an already-paid payout — recovery pending'
                            : entry.status === 'paid'
                              ? 'Settled'
                              : entry.status === 'processing'
                                ? 'Eligible — awaiting admin settlement'
                                : entry.status === 'cancelled'
                                  ? entry.cancelReason || 'Cancelled'
                                  : 'Waiting for delivery + return window'}
                        </p>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          {entry.referenceNumber || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-3 w-12 md:w-20 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onOpenPayout?.(entry._id)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                        >
                          <Eye className="w-4 h-4" />
                          <ArrowRight className="w-3 h-3 hidden md:inline" />
                        </button>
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
            Showing <strong className="text-slate-800 dark:text-slate-200">{entries.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> payments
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
