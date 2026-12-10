import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Eye,
  Edit,
  Trash2,
  CalendarRange,
  FileSpreadsheet,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  Wallet,
  Banknote,
  BookOpen,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import RowActionsMenu from '../components/RowActionsMenu';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

export const PURPOSE_META = {
  order_payment: { label: 'Order Payment', className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400' },
  wallet_topup: { label: 'Wallet Top-up', className: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400' },
  refund: { label: 'Refund', className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400' },
  payout: { label: 'Payout', className: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400' },
  vendor_payout: { label: 'Vendor Payout', className: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400' },
  commission: { label: 'Commission', className: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400' },
  adjustment: { label: 'Adjustment', className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400' },
  expense: { label: 'Expense', className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400' },
  manual: { label: 'Manual Entry', className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  other: { label: 'Other', className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

export const PURPOSE_OPTIONS = Object.entries(PURPOSE_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export const CHANNEL_OPTIONS = ['cash', 'upi', 'card', 'netbanking', 'bank', 'wallet', 'cheque', 'other'];

const DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'this_month', label: 'This Month' },
  { value: 'this_fy', label: 'This Financial Year' },
  { value: 'all', label: 'All Time' },
  { value: 'custom', label: 'Custom Range' },
];

const pad2 = (n) => String(n).padStart(2, '0');
const toInputDate = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

function getPresetRange(preset) {
  const now = new Date();
  if (preset === 'today') {
    const day = toInputDate(now);
    return { from: day, to: day };
  }
  if (preset === 'this_month') {
    return {
      from: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-01`,
      to: toInputDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };
  }
  if (preset === 'this_fy') {
    const startYear = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31` };
  }
  return { from: '', to: '' };
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function downloadBlob(data, filename, type) {
  const url = window.URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default function AdminPaymentRecordsPage({ onOpenRecord }) {
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    creditTotal: 0,
    debitTotal: 0,
    externalCreditTotal: 0,
    externalDebitTotal: 0,
    walletCreditTotal: 0,
    walletDebitTotal: 0,
    count: 0,
    netTotal: 0,
    cashNet: 0,
    openingCash: 0,
    closingCash: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('all');
  const [settlement, setSettlement] = useState('all');
  const [purpose, setPurpose] = useState('all');
  const [preset, setPreset] = useState('this_month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Payment Records',
      description: 'Passbook view of every credit and debit entry across the Bazardoot platform.',
      keywords: 'bazardoot, payments, records, passbook, credit, debit, ledger',
    });
  }, []);

  const range = useMemo(() => {
    if (preset === 'custom') return { from: customFrom, to: customTo };
    return getPresetRange(preset);
  }, [preset, customFrom, customTo]);

  const filterParams = useMemo(
    () => ({
      search: search.trim(),
      direction,
      settlement,
      purpose,
      dateFrom: range.from || '',
      dateTo: range.to || '',
    }),
    [search, direction, settlement, purpose, range.from, range.to]
  );

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payment-records', {
        params: { ...filterParams, page, limit: 15 },
      });
      setRecords(res.data?.data || []);
      if (res.data?.summary) setSummary(res.data.summary);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment records.');
    } finally {
      setLoading(false);
    }
  }, [filterParams, page]);

  useEffect(() => {
    const timer = setTimeout(fetchRecords, 200);
    return () => clearTimeout(timer);
  }, [fetchRecords]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const res = await apiClient.get('/api/payment-records/export', {
        params: { ...filterParams, format },
        responseType: 'blob',
      });
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === 'pdf') {
        downloadBlob(res.data, `payment-records-${stamp}.pdf`, 'application/pdf');
      } else {
        downloadBlob(
          res.data,
          `payment-records-${stamp}.xlsx`,
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
      }
      toast.success(`Exported payment records to ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting('');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/payment-records/${deleteTarget._id}`);
      toast.success('Payment record deleted.');
      setDeleteTarget(null);
      fetchRecords();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete payment record.');
    } finally {
      setDeleting(false);
    }
  };

  const rangeLabel =
    preset === 'all'
      ? 'All time'
      : range.from && range.to
        ? `${new Date(`${range.from}T00:00:00`).toLocaleDateString('en-IN')} — ${new Date(
            `${range.to}T00:00:00`
          ).toLocaleDateString('en-IN')}`
        : 'Custom range';

  const summaryCards = [
    {
      label: 'Credit (Cr)',
      value: summary.creditTotal,
      sub: `${summary.externalCreditTotal > 0 ? `External ₹${formatMoney(summary.externalCreditTotal)}` : 'No external credits'}`,
      icon: ArrowDownLeft,
      tone: 'emerald',
    },
    {
      label: 'Debit (Dr)',
      value: summary.debitTotal,
      sub: `${summary.externalDebitTotal > 0 ? `Cash out ₹${formatMoney(summary.externalDebitTotal)}` : 'No cash outflow'}`,
      icon: ArrowUpRight,
      tone: 'rose',
    },
    {
      label: 'Wallet (internal)',
      value: summary.walletCreditTotal - summary.walletDebitTotal,
      sub: `Cr ₹${formatMoney(summary.walletCreditTotal)} • Dr ₹${formatMoney(summary.walletDebitTotal)}`,
      icon: Wallet,
      tone: 'amber',
    },
    {
      label: 'Closing cash position',
      value: summary.closingCash,
      sub: `Net movement ₹${formatMoney(summary.netTotal)}`,
      icon: Banknote,
      tone: 'sky',
    },
  ];

  const toneClasses = {
    emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
    rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400',
    amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
    sky: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400',
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-2xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Payments — Records (Passbook)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every credit and debit entry across the system • {rangeLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{exporting === 'xlsx' ? 'Exporting...' : 'Excel'}</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exporting === 'pdf' ? 'Exporting...' : 'PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenRecord?.('new', 'add')}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${toneClasses[card.tone]}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <p
                className={`text-base sm:text-lg font-extrabold mt-1 truncate ${
                  card.value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                }`}
              >
                ₹{formatMoney(card.value)}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Wallet nuance note */}
      <div className="flex items-start space-x-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
        <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-[11px] sm:text-xs text-amber-800 dark:text-amber-200 leading-snug">
          Refunds credited straight to a customer&apos;s wallet are recorded as <strong>Dr</strong> but marked{' '}
          <strong>Wallet (internal)</strong>. The money never leaves the business — it only moves into a wallet
          liability — so it is excluded from the cash outflow and closing cash position totals.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search order #, customer, mobile, email, description..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center gap-2">
          <select
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Cr / Dr</option>
            <option value="credit">Credit (Cr)</option>
            <option value="debit">Debit (Dr)</option>
          </select>

          <select
            value={settlement}
            onChange={(e) => {
              setSettlement(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Settlements</option>
            <option value="external">External (Cash/Bank)</option>
            <option value="wallet">Wallet (Internal)</option>
          </select>

          <select
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Purposes</option>
            {PURPOSE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={preset}
            onChange={(e) => {
              setPreset(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {DATE_PRESETS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchRecords}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 justify-self-start"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {preset === 'custom' && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
            <CalendarRange className="w-4 h-4" />
            <span>Custom range</span>
          </span>
          <input
            type="date"
            value={customFrom}
            onChange={(e) => {
              setCustomFrom(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => {
              setCustomTo(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          />
        </div>
      )}

      {/* Table */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3 w-[46%] md:w-[34%]">Entry</th>
                <th className="py-3 px-3 hidden md:table-cell w-[18%]">Settlement</th>
                <th className="py-3 px-3 hidden md:table-cell w-[18%]">Purpose</th>
                <th className="py-3 px-3 w-[30%] md:w-[20%]">Amount</th>
                <th className="py-2 px-1 w-12 md:w-16 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Loading payment records...</span>
                    </span>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No passbook entries found for this range.
                  </td>
                </tr>
              ) : (
                records.map((record) => {
                  const isCredit = record.direction === 'credit';
                  const isWallet = record.settlement === 'wallet';
                  const purposeMeta = PURPOSE_META[record.purpose] || PURPOSE_META.other;
                  return (
                    <tr
                      key={record._id}
                      onClick={() => onOpenRecord?.(record._id, 'view')}
                      className="cursor-pointer even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <td className="py-3 px-3 min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {record.description || purposeMeta.label}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{formatDate(record.entryDate)}</span>
                          {record.orderNumber && (
                            <span className="font-mono font-semibold">• {record.orderNumber}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 md:hidden">
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isWallet
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {isWallet ? <Wallet className="w-2.5 h-2.5" /> : <Banknote className="w-2.5 h-2.5" />}
                            {isWallet ? 'Wallet' : 'External'}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${purposeMeta.className}`}>
                            {purposeMeta.label}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 hidden md:table-cell">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            isWallet
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {isWallet ? <Wallet className="w-3 h-3" /> : <Banknote className="w-3 h-3" />}
                          {isWallet ? 'Wallet' : 'External'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5 uppercase truncate">
                          {record.channel || '—'}
                        </p>
                      </td>

                      <td className="py-3 px-3 hidden md:table-cell">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${purposeMeta.className}`}>
                          {purposeMeta.label}
                        </span>
                        {record.userName && (
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">{record.userName}</p>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <p
                          className={`text-sm font-extrabold truncate ${
                            isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isCredit ? '+' : '−'}₹{formatMoney(record.amount)}
                        </p>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isCredit
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {isCredit ? 'Cr' : 'Dr'}
                        </span>
                      </td>

                      <td className="py-3 px-1 md:px-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActionsMenu
                          actions={[
                            {
                              label: 'View',
                              icon: Eye,
                              iconClass: 'text-slate-500',
                              onClick: () => onOpenRecord?.(record._id, 'view'),
                            },
                            {
                              label: 'Edit',
                              icon: Edit,
                              iconClass: 'text-sky-600 dark:text-sky-400',
                              onClick: () => onOpenRecord?.(record._id, 'edit'),
                            },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              onClick: () => setDeleteTarget(record),
                            },
                          ]}
                        />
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
            Showing <strong className="text-slate-800 dark:text-slate-200">{records.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> entries
            {summary.count !== pagination.total && (
              <span className="hidden sm:inline"> • summary covers {summary.count} entries</span>
            )}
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

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Payment Record?"
        message="This passbook entry will be permanently removed. The underlying order or wallet transaction is not affected."
        itemName={
          deleteTarget
            ? `${deleteTarget.direction === 'credit' ? 'Cr' : 'Dr'} ₹${formatMoney(deleteTarget.amount)} • ${
                deleteTarget.orderNumber || deleteTarget.description || 'Manual entry'
              }`
            : ''
        }
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
