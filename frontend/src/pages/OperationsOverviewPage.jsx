import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  RefreshCw,
  Download,
  ShoppingBag,
  Truck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  IndianRupee,
  Receipt,
  Wallet,
  TrendingUp,
  TrendingDown,
  Percent,
  Store,
  Building2,
  Bike,
  PlayCircle,
  Clock,
  Ticket,
  Inbox,
  MessageSquare,
  AlertTriangle,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';
import { TICKET_STATUS_META, TICKET_PRIORITY_META } from '../components/TicketModals';

const RANGE_OPTIONS = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_fy', label: 'This Financial Year' },
  { value: 'last_fy', label: 'Last Financial Year' },
  { value: 'custom', label: 'Custom Range' },
];

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function startOfMonthISO() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

export default function OperationsOverviewPage({ onNavigateToPay, onNavigateToManageTickets }) {
  const { activeRole } = useAuth();
  const isAdmin = ['super_admin', 'admin'].includes(activeRole);
  const isSupportManager = activeRole === 'customer_support_manager';
  const isSupportAgent = activeRole === 'customer_support_agent';
  const isSupport = isSupportManager || isSupportAgent;

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Operations Overview',
      description: 'Orders, collections, commissions, GST and payout performance for your Bazardoot operations.',
      keywords: 'bazardoot, operations overview, dashboard, payouts, commissions, gst',
    });
  }, []);

  const [range, setRange] = useState('this_month');
  const [dateFrom, setDateFrom] = useState(startOfMonthISO());
  const [dateTo, setDateTo] = useState(todayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [runningSweep, setRunningSweep] = useState(false);

  // Support desk ticket overview (agents & support managers)
  const [ticketData, setTicketData] = useState(null);
  const [ticketLoading, setTicketLoading] = useState(false);

  const fetchTicketOverview = useCallback(async () => {
    setTicketLoading(true);
    try {
      const res = await apiClient.get('/api/tickets/overview');
      setTicketData(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load support ticket overview.');
    } finally {
      setTicketLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSupport) fetchTicketOverview();
  }, [isSupport, fetchTicketOverview]);

  const fetchOverview = useCallback(async () => {
    // Support agents do not have payout-desk access; their overview is ticket-only.
    if (isSupportAgent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payouts/overview', {
        params: {
          range,
          dateFrom: range === 'custom' ? dateFrom : undefined,
          dateTo: range === 'custom' ? dateTo : undefined,
        },
      });
      setData(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load operations overview.');
    } finally {
      setLoading(false);
    }
  }, [range, dateFrom, dateTo, isSupportAgent]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await apiClient.get('/api/payouts/export', {
        params: {
          format,
          range,
          dateFrom: range === 'custom' ? dateFrom : undefined,
          dateTo: range === 'custom' ? dateTo : undefined,
        },
        responseType: 'blob',
      });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `payout-report.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Payout report downloaded.');
    } catch {
      toast.error('Failed to download report.');
    } finally {
      setExporting(false);
    }
  };

  const handleRunSweep = async () => {
    setRunningSweep(true);
    try {
      const res = await apiClient.post('/api/payouts/run-eligibility');
      const summary = res.data?.data || {};
      toast.success(
        `Sweep complete: ${summary.releasedEntries || 0} payout(s) released from ${
          summary.eligibleOrders || 0
        } eligible order(s).`
      );
      fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payout sweep failed.');
    } finally {
      setRunningSweep(false);
    }
  };

  const orderStats = data?.orderStats || {};
  const moneyStats = data?.money || {};
  const payouts = data?.payouts || {};
  const commissions = data?.commissions || {};
  const platform = data?.platform;
  const returns = data?.returns || {};
  const chart = useMemo(() => data?.chart || [], [data]);
  const pendingPayoutTotal = round2(Number(payouts.inProgressTotal || 0) + Number(payouts.processingTotal || 0));
  const pendingPayoutCount = Number(payouts.inProgressCount || 0) + Number(payouts.processingCount || 0);
  const deliveredOrders = Number(orderStats.completed || 0);
  const totalOrders = Number(orderStats.total || 0);
  const avgOrderValue = totalOrders > 0 ? round2(Number(moneyStats.grossCollections || 0) / totalOrders) : 0;
  const deliveryRate = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;
  const cancelRate = totalOrders > 0 ? Math.round((Number(orderStats.cancelled || 0) / totalOrders) * 100) : 0;
  const maxChartValue = useMemo(
    () => Math.max(1, ...chart.map((row) => Math.max(Number(row.revenue || 0), Number(row.payout || 0)))),
    [chart]
  );

  const statusBars = [
    { label: 'Placed', value: orderStats.placed || 0, color: 'bg-sky-500' },
    { label: 'Confirmed', value: orderStats.confirmed || 0, color: 'bg-indigo-500' },
    { label: 'Packed', value: orderStats.packed || 0, color: 'bg-purple-500' },
    { label: 'In Transit', value: orderStats.inTransit || 0, color: 'bg-amber-500' },
    { label: 'Completed', value: orderStats.completed || 0, color: 'bg-emerald-500' },
    { label: 'Cancelled', value: orderStats.cancelled || 0, color: 'bg-rose-500' },
  ];
  const maxStatus = Math.max(1, ...statusBars.map((row) => row.value));

  const kpiCards = [
    {
      label: 'Total Orders',
      value: totalOrders,
      icon: ShoppingBag,
      tone: 'text-sky-500',
      hint: `${deliveredOrders} delivered`,
    },
    {
      label: 'In Transit',
      value: orderStats.inTransit || 0,
      icon: Truck,
      tone: 'text-amber-500',
      hint: 'Shipped but not delivered',
    },
    {
      label: 'Completed',
      value: deliveredOrders,
      icon: CheckCircle2,
      tone: 'text-emerald-500',
      hint: `${deliveryRate}% delivery rate`,
    },
    {
      label: 'Cancelled',
      value: orderStats.cancelled || 0,
      icon: XCircle,
      tone: 'text-rose-500',
      hint: `${cancelRate}% of orders`,
    },
    {
      label: 'Returns',
      value: returns.total || 0,
      icon: RotateCcw,
      tone: 'text-orange-500',
      hint: `${returns.refunded || 0} refunded • ${money(returns.refundAmount || 0)}`,
    },
    {
      label: 'Collections',
      value: money(moneyStats.grossCollections),
      icon: IndianRupee,
      tone: 'text-emerald-600',
      hint: `Avg ${money(avgOrderValue)} / order`,
    },
    {
      label: 'GST',
      value: money(moneyStats.gstTotal),
      icon: Receipt,
      tone: 'text-violet-500',
      hint: 'Collected & remitted by sellers',
    },
    isAdmin
      ? {
          label: 'Platform P&L',
          value: money(platform?.platformNet),
          icon: (platform?.platformNet || 0) >= 0 ? TrendingUp : TrendingDown,
          tone: (platform?.platformNet || 0) >= 0 ? 'text-emerald-600' : 'text-rose-500',
          hint: 'Seller commission − partner commissions',
        }
      : {
          label: activeRole === 'seller' ? 'Net Collection' : 'Commission Earned',
          value: money(commissions.total),
          icon: Wallet,
          tone: 'text-emerald-600',
          hint: activeRole === 'seller' ? 'Net amount after platform commission' : 'Net payout after commissions',
        },
    {
      label: 'Pending Payouts',
      value: money(pendingPayoutTotal),
      icon: Clock,
      tone: 'text-amber-600',
      hint: `${pendingPayoutCount} payout(s) in progress/processing`,
    },
    {
      label: 'Paid Payouts',
      value: money(payouts.paidTotal || 0),
      icon: CheckCircle2,
      tone: 'text-emerald-600',
      hint: `${payouts.paidCount || 0} payout(s) paid`,
    },
  ];

  const hasRecoveries = Boolean(data?.recoveries && (data.recoveries.dueCount > 0 || data.recoveries.settledCount > 0));
  if (hasRecoveries) {
    kpiCards.push({
      label: 'Return Recoveries',
      value: money(data.recoveries.dueTotal),
      icon: RotateCcw,
      tone: 'text-fuchsia-600 dark:text-fuchsia-400',
      hint: `${data.recoveries.dueCount} due${data.recoveries.settledCount > 0 ? ` • ${data.recoveries.settledCount} settled` : ''}`,
    });
  }

  // ---- Support desk ticket KPIs -------------------------------------------
  const ticketStats = ticketData?.stats || {};
  const recentTickets = ticketData?.recent || [];

  const agentTicketKpis = [
    {
      label: 'My Active Tickets',
      value: ticketStats.assignedActive || 0,
      icon: Inbox,
      tone: 'text-sky-500',
      hint: `${ticketStats.assignedOpen || 0} open • ${ticketStats.assignedInProgress || 0} in progress`,
    },
    {
      label: 'In Progress',
      value: ticketStats.assignedInProgress || 0,
      icon: Clock,
      tone: 'text-indigo-500',
      hint: 'Assigned to you',
    },
    {
      label: 'Waiting on User',
      value: ticketStats.assignedWaiting || 0,
      icon: MessageSquare,
      tone: 'text-amber-500',
      hint: 'Awaiting customer reply',
    },
    {
      label: 'Resolved by Me',
      value: ticketStats.resolvedByMe || 0,
      icon: CheckCircle2,
      tone: 'text-emerald-500',
      hint: `${ticketStats.resolvedToday || 0} resolved today`,
    },
    {
      label: 'Urgent Assigned',
      value: ticketStats.assignedUrgent || 0,
      icon: AlertTriangle,
      tone: 'text-rose-500',
      hint: 'High / urgent priority',
    },
    {
      label: 'Unassigned Queue',
      value: ticketStats.unassigned || 0,
      icon: Ticket,
      tone: 'text-orange-500',
      hint: 'Active tickets awaiting an agent',
    },
    {
      label: 'All Active Tickets',
      value: ticketStats.active || 0,
      icon: UserCheck,
      tone: 'text-violet-500',
      hint: `${ticketStats.inProgress || 0} in progress desk-wide`,
    },
    {
      label: 'Total Tickets',
      value: ticketStats.totalAll || 0,
      icon: Ticket,
      tone: 'text-slate-500',
      hint: `${ticketStats.closed || 0} closed all-time`,
    },
  ];

  const managerTicketKpis = [
    { label: 'Assigned to Me', value: ticketStats.assignedActive || 0, icon: Inbox, tone: 'text-sky-500' },
    { label: 'Unassigned Queue', value: ticketStats.unassigned || 0, icon: Ticket, tone: 'text-orange-500' },
    { label: 'Urgent Active', value: ticketStats.urgentActive || 0, icon: AlertTriangle, tone: 'text-rose-500' },
    { label: 'In Progress', value: ticketStats.inProgress || 0, icon: Clock, tone: 'text-indigo-500' },
    { label: 'Waiting on User', value: ticketStats.waitingOnUser || 0, icon: MessageSquare, tone: 'text-amber-500' },
    { label: 'Resolved / Closed', value: (ticketStats.resolved || 0) + (ticketStats.closed || 0), icon: CheckCircle2, tone: 'text-emerald-500' },
  ];

  if (isSupportAgent) {
    return (
      <div className="flex-1 flex flex-col space-y-4 min-w-0">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Support Operations Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your assigned tickets, resolution progress and the live unassigned queue.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchTicketOverview}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${ticketLoading ? 'animate-spin' : ''}`} />
            </button>
            {onNavigateToManageTickets && (
              <button
                type="button"
                onClick={onNavigateToManageTickets}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                <Ticket className="w-3.5 h-3.5" />
                Manage My Tickets
              </button>
            )}
          </div>
        </div>

        {/* Ticket KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {agentTicketKpis.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {card.label}
                  </span>
                  <Icon className={`w-4 h-4 ${card.tone}`} />
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {ticketLoading && !ticketData ? '—' : card.value}
                </div>
                <div className="text-[11px] text-slate-400">{card.hint}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Recent assigned tickets */}
          <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Inbox className="w-4 h-4 text-sky-500" />
                My Recent Tickets
              </h3>
              {onNavigateToManageTickets && (
                <button
                  type="button"
                  onClick={onNavigateToManageTickets}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {recentTickets.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                {ticketLoading ? 'Loading your tickets...' : 'No active tickets assigned to you right now.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTickets.map((t) => {
                  const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
                  const priorityMeta = TICKET_PRIORITY_META[t.priority] || TICKET_PRIORITY_META.medium;
                  return (
                    <div key={t._id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                          {t.ticketNumber}
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.subject}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.createdBy?.name || 'User'} • {new Date(t.updatedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${priorityMeta.badgeClass}`}>
                          {priorityMeta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Queue snapshot */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-violet-500" />
              Desk Snapshot
            </h3>
            {[
              ['Unassigned active', ticketStats.unassigned || 0],
              ['Urgent active (desk)', ticketStats.urgentActive || 0],
              ['In progress (desk)', ticketStats.inProgress || 0],
              ['Waiting on user (desk)', ticketStats.waitingOnUser || 0],
              ['Resolved (desk)', ticketStats.resolved || 0],
              ['Closed (desk)', ticketStats.closed || 0],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <span className="text-slate-500 dark:text-slate-400">{label}</span>
                <span className="font-bold text-slate-900 dark:text-white">{value}</span>
              </div>
            ))}
            <p className="text-[11px] text-slate-400 pt-1">
              Unassigned tickets are picked up by admins and support managers from the desk queue.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Operations Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAdmin
                ? 'Platform-wide orders, collections, commissions, GST and profit & loss.'
                : 'Your orders, collections, commissions and payout performance.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-slate-400" />
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
              />
            </div>
          )}

          <button
            type="button"
            onClick={fetchOverview}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Support desk ticket snapshot (support manager) */}
      {isSupportManager && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Ticket className="w-4 h-4 text-sky-500" />
              Support Desk
            </h3>
            {onNavigateToManageTickets && (
              <button
                type="button"
                onClick={onNavigateToManageTickets}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                Open Queue <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {managerTicketKpis.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {card.label}
                    </span>
                    <Icon className={`w-3.5 h-3.5 ${card.tone}`} />
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white">{card.value}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Range label + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing{' '}
          <strong className="text-slate-800 dark:text-slate-200">
            {data?.range ? `${new Date(data.range.from).toLocaleDateString('en-IN')} – ${new Date(data.range.to).toLocaleDateString('en-IN')}` : '—'}
          </strong>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              disabled={runningSweep}
              onClick={handleRunSweep}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold disabled:opacity-50"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {runningSweep ? 'Running...' : 'Run Payout Sweep'}
            </button>
          )}
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            XLSX
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          {isAdmin || isSupport ? (
            <button
              type="button"
              onClick={() => onNavigateToPay?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <Wallet className="w-3.5 h-3.5" />
              To Pay Queue
            </button>
          ) : null}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {kpiCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div
              key={index}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.tone}`} />
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                {loading ? '—' : card.value}
              </div>
              <div className="text-[11px] text-slate-400">{card.hint}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Revenue vs payout chart */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              Revenue vs Payout
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" /> Revenue
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-violet-500" /> Payout
              </span>
            </div>
          </div>

          {chart.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
              No data for this period yet.
            </p>
          ) : (
            <div className="flex items-end gap-3 h-52 overflow-x-auto pb-1">
              {chart.map((row) => {
                const revenueHeight = Math.max(4, Math.round((Number(row.revenue || 0) / maxChartValue) * 100));
                const payoutHeight = Math.max(4, Math.round((Number(row.payout || 0) / maxChartValue) * 100));
                return (
                  <div key={row.key} className="flex-1 min-w-[46px] flex flex-col items-center gap-1">
                    <div className="flex items-end gap-1 h-40 w-full justify-center">
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-sky-500/90"
                        style={{ height: `${revenueHeight}%` }}
                        title={`Revenue ${money(row.revenue)}`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-violet-500/90"
                        style={{ height: `${payoutHeight}%` }}
                        title={`Payout ${money(row.payout)}`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Order status breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-sky-500" />
            Order Pipeline
          </h3>
          <div className="space-y-2.5">
            {statusBars.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{row.label}</span>
                  <span className="font-bold text-slate-900 dark:text-white">{row.value}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${Math.round((row.value / maxStatus) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Money summary */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-emerald-500" />
            Money Summary
          </h3>
          {[
            ['Gross collections', moneyStats.grossCollections],
            ['Goods value', moneyStats.goodsValue],
            ['Coupon discounts', moneyStats.couponTotal],
            ['GST collected', moneyStats.gstTotal],
            ['Shipping charged', moneyStats.shippingTotal],
            ['Seller shipping share', moneyStats.sellerShipping],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <span className="text-slate-500 dark:text-slate-400">{label}</span>
              <span className="font-bold text-slate-900 dark:text-white">{money(value)}</span>
            </div>
          ))}
        </div>

        {/* Commission / payout summary */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Percent className="w-4 h-4 text-violet-500" />
            {activeRole === 'seller' ? 'Payouts & Earnings' : 'Commissions & Payouts'}
          </h3>
          {activeRole === 'seller' ? (
            <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1"><Wallet className="w-3.5 h-3.5" /> Net collection</span>
              <span className="font-bold text-slate-900 dark:text-white">{money(commissions.total)}</span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1"><Store className="w-3.5 h-3.5" /> Seller payouts</span>
                <span className="font-bold text-slate-900 dark:text-white">{money(commissions.paidToSeller)}</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> Franchise commission</span>
                <span className="font-bold text-slate-900 dark:text-white">{money(commissions.paidToFranchise)}</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1"><Bike className="w-3.5 h-3.5" /> Delivery commission</span>
                <span className="font-bold text-slate-900 dark:text-white">{money(commissions.paidToDeliveryPartner)}</span>
              </div>
            </>
          )}
          <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Paid out</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{money(payouts.paidTotal)} <span className="text-[10px] font-semibold text-slate-400">({payouts.paidCount || 0})</span></span>
          </div>
          <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Processing</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">{money(payouts.processingTotal)} <span className="text-[10px] font-semibold text-slate-400">({payouts.processingCount || 0})</span></span>
          </div>
          <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">In progress</span>
            <span className="font-bold text-sky-600 dark:text-sky-400">{money(payouts.inProgressTotal)} <span className="text-[10px] font-semibold text-slate-400">({payouts.inProgressCount || 0})</span></span>
          </div>
          <div className="flex items-center justify-between text-xs py-1">
            <span className="text-slate-500 dark:text-slate-400">Cancelled payouts</span>
            <span className="font-bold text-slate-700 dark:text-slate-200">{money(payouts.cancelledTotal || 0)} <span className="text-[10px] font-semibold text-slate-400">({payouts.cancelledCount || 0})</span></span>
          </div>
        </div>

        {/* Platform P&L / schedule */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-500" />
            {isAdmin ? 'Platform P&L' : 'Performance & Payout Schedule'}
          </h3>
          {isAdmin && platform ? (
            <>
              {[
                ['Seller commission', platform.sellerCommission],
                ['Franchise commission', -platform.franchiseCommission],
                ['Delivery commission', -platform.deliveryCommission],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">{label}</span>
                  <span className={`font-bold ${value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                    {money(value)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between text-sm pt-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Net platform profit</span>
                <span className={`font-extrabold ${platform.platformNet >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {money(platform.platformNet)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                Platform earns the seller commission and pays franchise and delivery partner commissions from it.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Delivery rate</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{deliveryRate}%</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Cancellation rate</span>
                <span className="font-bold text-rose-600 dark:text-rose-400">{cancelRate}%</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Avg order value</span>
                <span className="font-bold text-slate-900 dark:text-white">{money(avgOrderValue)}</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Last eligible sweep</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {data?.scheduler?.lastRunDate || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Sweep status</span>
                <span className={`font-bold capitalize ${data?.scheduler?.lastStatus === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {data?.scheduler?.lastStatus || 'Pending'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                Payouts become eligible automatically at midnight after delivery + return window + 3 day cooling-off.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
