import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Hourglass,
  XCircle,
  Wallet,
  PlayCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import RowActionsMenu from '../components/RowActionsMenu';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';
import { useAuth } from '../atoms/authAtom';

const STATUS_BADGE = {
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
  processing: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400',
  in_progress: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400',
  paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
  cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400',
};

const ROLE_LABEL = {
  customer: 'Customer',
  seller: 'Seller',
  franchise: 'Franchise',
  delivery_partner: 'Delivery Partner',
};

export default function AdminPaymentsPage({ direction = 'to_pay', onOpenOrder, onOpenPayout }) {
  const { activeRole } = useAuth();
  const isToPay = direction === 'to_pay';
  const pageTitle = isToPay ? 'To Pay' : 'To Receive';
  const canRunSweep = isToPay && ['super_admin', 'admin'].includes(activeRole);

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - Payments: ${pageTitle}`,
      description: `Manage ${pageTitle} entries and refunds in Bazardoot Admin.`,
      keywords: 'bazardoot, payments, to pay, to receive, refunds',
    });
  }, [pageTitle]);

  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({
    pendingTotal: 0,
    pendingCount: 0,
    processingTotal: 0,
    processingCount: 0,
    inProgressTotal: 0,
    inProgressCount: 0,
    paidTotal: 0,
    paidCount: 0,
    cancelledTotal: 0,
    cancelledCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [runningSweep, setRunningSweep] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [payeeRoleFilter, setPayeeRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [markPaidTarget, setMarkPaidTarget] = useState(null);
  const [markPaidNote, setMarkPaidNote] = useState('');
  const [markPaidReference, setMarkPaidReference] = useState('');
  const [markPaidChannel, setMarkPaidChannel] = useState('bank');
  const [submittingPaid, setSubmittingPaid] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [direction]);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payments', {
        params: {
          direction,
          status: statusFilter,
          payeeRole: payeeRoleFilter === 'all' ? undefined : payeeRoleFilter,
          search: search.trim(),
          page,
          limit: 15,
        },
      });
      setEntries(res.data?.data || []);
      if (res.data?.summary) setSummary(res.data.summary);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to load ${pageTitle} entries.`);
    } finally {
      setLoading(false);
    }
  }, [direction, statusFilter, payeeRoleFilter, search, page, pageTitle]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchEntries();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchEntries]);

  const handleRunSweep = async () => {
    setRunningSweep(true);
    try {
      const res = await apiClient.post('/api/payouts/run-eligibility');
      const summary = res.data?.data || {};
      const released = Number(summary.releasedEntries || 0);
      const scanned = Number(summary.scanned || 0);
      toast.success(
        released > 0
          ? `Eligibility sweep done: ${released} payout(s) released (${scanned} delivered order(s) scanned).`
          : `Eligibility sweep done: no new payouts released (${scanned} delivered order(s) scanned).`
      );
      fetchEntries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to run payout eligibility sweep.');
    } finally {
      setRunningSweep(false);
    }
  };

  const handleConfirmMarkPaid = async () => {
    if (!markPaidTarget) return;
    const isPartnerPayout = markPaidTarget.entryType === 'partner_payout';
    if (isPartnerPayout && !markPaidReference.trim()) {
      toast.warning('A payment reference number is required for partner payouts.');
      return;
    }
    setSubmittingPaid(true);
    try {
      const res = await apiClient.patch(`/api/payments/${markPaidTarget._id}/mark-paid`, {
        note: markPaidNote.trim(),
        referenceNumber: markPaidReference.trim(),
        channel: markPaidChannel,
      });
      toast.success(res.data?.message || 'Marked as paid.');
      setMarkPaidTarget(null);
      setMarkPaidNote('');
      setMarkPaidReference('');
      setMarkPaidChannel('bank');
      fetchEntries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to mark as paid.');
    } finally {
      setSubmittingPaid(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiClient.delete(`/api/payments/${deleteTarget._id}`);
      toast.success(res.data?.message || 'Payment entry deleted.');
      setDeleteTarget(null);
      fetchEntries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete payment entry.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header + Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isToPay
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {isToPay ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownLeft className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Payments — {pageTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isToPay
                ? 'Eligible partner payouts (sellers, franchises, delivery partners) plus pending customer refunds'
                : 'Pending receivables owed to the platform'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isToPay && (
            <div className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-900/50">
              <span className="text-sky-700 dark:text-sky-300 font-bold">
                Payouts ({summary.processingCount || 0}): ₹{Number(summary.processingTotal || 0).toFixed(2)}
              </span>
            </div>
          )}
          <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50">
            <span className="text-amber-700 dark:text-amber-300 font-bold">
              Pending ({summary.pendingCount || 0}): ₹{Number(summary.pendingTotal || 0).toFixed(2)}
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/50">
            <span className="text-emerald-700 dark:text-emerald-300 font-bold">
              Paid ({summary.paidCount || 0}): ₹{Number(summary.paidTotal || 0).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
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
            placeholder="Search order #, customer name, mobile, email, reason..."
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
          <option value="all">{isToPay ? 'Actionable Queue' : 'All Statuses'}</option>
          <option value="processing">Processing (Partner Payouts)</option>
          <option value="pending">Pending (Refunds)</option>
          <option value="in_progress">In Progress</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>

        {isToPay && (
          <select
            value={payeeRoleFilter}
            onChange={(e) => {
              setPayeeRoleFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Payees</option>
            <option value="seller">Sellers</option>
            <option value="franchise">Franchises</option>
            <option value="delivery_partner">Delivery Partners</option>
            <option value="customer">Customers (Refunds)</option>
          </select>
        )}

        {canRunSweep && (
          <button
            type="button"
            onClick={handleRunSweep}
            disabled={runningSweep}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-60 self-start md:self-auto"
            title="Manually check delivered orders whose return window + 3-day cooling-off has passed and move them to Processing"
          >
            <PlayCircle className={`w-4 h-4 ${runningSweep ? 'animate-pulse' : ''}`} />
            <span>{runningSweep ? 'Checking...' : 'Run Eligibility Sweep'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={fetchEntries}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 self-start md:self-auto"
          title="Refresh list"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Data Table */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Order / User</th>
                <th className="py-3 px-4 hidden md:table-cell">Reason</th>
                <th className="py-3 px-4 hidden sm:table-cell">Method & Amount</th>
                <th className="py-3 px-4 hidden md:table-cell">Status</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    Loading {pageTitle.toLowerCase()} records...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No {pageTitle.toLowerCase()} entries found.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isPaid = entry.status === 'paid';
                  const isCancelled = entry.status === 'cancelled';
                  const isPartnerPayout = entry.entryType === 'partner_payout';
                  const statusClass = STATUS_BADGE[entry.status] || STATUS_BADGE.pending;
                  const rowActions = [];

                  if (!isPaid && !isCancelled) {
                    rowActions.push({
                      label:
                        isPartnerPayout && entry.direction === 'to_receive'
                          ? 'Mark Received'
                          : 'Mark Paid',
                      icon: CheckCircle2,
                      onClick: () => {
                        setMarkPaidNote('');
                        setMarkPaidReference('');
                        setMarkPaidChannel('bank');
                        setMarkPaidTarget(entry);
                      },
                    });
                  }

                  if (isPartnerPayout && onOpenPayout) {
                    rowActions.push({
                      label: entry.direction === 'to_receive' ? 'View Recovery' : 'View Payout',
                      icon: Wallet,
                      onClick: () => onOpenPayout(entry._id),
                    });
                  }

                  if (entry.orderId && onOpenOrder) {
                    rowActions.push({
                      label: 'View Order',
                      icon: Eye,
                      onClick: () => onOpenOrder(entry.orderId),
                    });
                  }

                  if (!isPaid) {
                    rowActions.push({
                      label: 'Delete',
                      icon: Trash2,
                      variant: 'danger',
                      onClick: () => setDeleteTarget(entry),
                    });
                  }

                  const openRow = () => {
                    if (isPartnerPayout && onOpenPayout) onOpenPayout(entry._id);
                    else if (entry.orderId && onOpenOrder) onOpenOrder(entry.orderId);
                  };

                  const commission = entry.breakdown?.commission || {};

                  return (
                    <tr
                      key={entry._id}
                      onClick={openRow}
                      className={`even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 transition-colors ${
                        (isPartnerPayout && onOpenPayout) || (entry.orderId && onOpenOrder) ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold font-mono text-slate-900 dark:text-white">
                            {entry.orderNumber || 'MANUAL'}
                          </span>
                          {isPartnerPayout && (
                            <span className="px-1.5 py-0.5 rounded-md bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-bold uppercase">
                              {ROLE_LABEL[entry.payeeRole] || entry.payeeRole}
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                            {entry.userName || (isPartnerPayout ? ROLE_LABEL[entry.payeeRole] : 'Customer')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[entry.userMobile, entry.userEmail].filter(Boolean).join(' • ') ||
                            new Date(entry.createdAt).toLocaleDateString()}
                        </p>
                        <div className="flex items-center gap-2 mt-1 md:hidden">
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹{Number(entry.amount || 0).toFixed(2)}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${statusClass}`}>
                            {String(entry.status || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell max-w-xs">
                        {isPartnerPayout ? (
                          <>
                            <p className="text-slate-700 dark:text-slate-200 line-clamp-2">
                              {commission.type === 'percent'
                                ? `${commission.value}% commission on ₹${Number(entry.breakdown?.netGoods || 0).toFixed(2)}`
                                : `Flat ₹${Number(commission.value || commission.amount || 0).toFixed(2)} commission`}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              Net payable ₹{Number(entry.breakdown?.netPayable || entry.amount || 0).toFixed(2)}
                              {entry.breakdown?.shippingDeduction
                                ? ` • Shipping ₹${Number(entry.breakdown.shippingDeduction).toFixed(2)}`
                                : ''}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-slate-700 dark:text-slate-200 line-clamp-2">
                              {entry.reason || '—'}
                            </p>
                            {entry.note && (
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">Note: {entry.note}</p>
                            )}
                          </>
                        )}
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell">
                        <p className="font-extrabold text-slate-900 dark:text-white">
                          ₹{Number(entry.amount || 0).toFixed(2)}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 uppercase mt-0.5">
                          {entry.paymentMethod && (
                            <PaymentGatewayLogo gatewayId={entry.paymentMethod} name={entry.paymentMethod} size="xs" />
                          )}
                          <span>{entry.paymentMethod || (entry.paidAt ? 'settled' : 'manual')}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${statusClass}`}>
                          {isPaid ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : entry.status === 'cancelled' ? (
                            <XCircle className="w-3 h-3" />
                          ) : entry.status === 'processing' ? (
                            <Hourglass className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>{String(entry.status || '').replace(/_/g, ' ')}</span>
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {isPaid && entry.paidAt
                            ? `Paid ${new Date(entry.paidAt).toLocaleDateString()}`
                            : entry.eligibleAt
                              ? `Eligible ${new Date(entry.eligibleAt).toLocaleDateString()}`
                              : new Date(entry.createdAt).toLocaleDateString()}
                        </p>
                        {entry.referenceNumber && (
                          <p className="text-[10px] text-slate-400 font-mono truncate">
                            Ref: {entry.referenceNumber}
                          </p>
                        )}
                      </td>

                      <td
                        className="py-3 px-3 w-12 md:w-20 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionsMenu actions={rowActions} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{entries.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> entries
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

      {/* Mark Paid Modal */}
      {markPaidTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {markPaidTarget.direction === 'to_receive'
                    ? 'Mark Recovery as Received'
                    : `Mark ${markPaidTarget.entryType === 'partner_payout' ? 'Payout' : 'Payment'} as Paid`}{' '}
                  (₹{Number(markPaidTarget.amount || 0).toFixed(2)})
                </h3>
                <button
                  type="button"
                  onClick={() => setMarkPaidTarget(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Confirming {markPaidTarget.direction === 'to_receive' ? 'recovery' : 'payout'} for{' '}
                <strong>{markPaidTarget.orderNumber || markPaidTarget.userName || 'this entry'}</strong>
                {markPaidTarget.entryType === 'partner_payout' && (
                  <span className="ml-1 text-violet-600 dark:text-violet-400 font-bold">
                    ({ROLE_LABEL[markPaidTarget.payeeRole] || markPaidTarget.payeeRole})
                  </span>
                )}
                .
              </p>

              {markPaidTarget.entryType === 'partner_payout' && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Payment Reference <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={markPaidReference}
                      onChange={(e) => setMarkPaidReference(e.target.value)}
                      placeholder="UTR / NEFT / UPI reference"
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Settlement Channel
                    </label>
                    <select
                      value={markPaidChannel}
                      onChange={(e) => setMarkPaidChannel(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="bank">Bank Transfer</option>
                      <option value="upi">UPI</option>
                      <option value="cash">Cash</option>
                      <option value="cheque">Cheque</option>
                    </select>
                  </div>
                </>
              )}

              <textarea
                rows={2}
                value={markPaidNote}
                onChange={(e) => setMarkPaidNote(e.target.value)}
                placeholder="Optional note for the audit trail"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMarkPaidTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingPaid}
                  onClick={handleConfirmMarkPaid}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingPaid ? 'Saving...' : 'Confirm Paid'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Delete Payment Entry?
                </h3>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Are you sure you want to delete this ₹{Number(deleteTarget.amount || 0).toFixed(2)} entry
                {deleteTarget.orderNumber ? ` (${deleteTarget.orderNumber})` : ''}? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Keep
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {deleting ? 'Deleting...' : 'Delete Entry'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
