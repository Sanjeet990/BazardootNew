import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Wallet,
  Package,
  MapPin,
  Truck,
  CreditCard,
  Clock,
  CheckCircle2,
  Hourglass,
  XCircle,
  Printer,
  RefreshCw,
  Receipt,
  Percent,
  RotateCcw,
  CalendarDays,
  Hash,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

const STATUS_META = {
  in_progress: {
    label: 'In Progress',
    icon: Hourglass,
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    note: 'The order is not yet delivered / the return window is still open.',
  },
  processing: {
    label: 'Processing',
    icon: Clock,
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    note: 'Eligible for payout. Admin will settle it from the To Pay queue.',
  },
  paid: {
    label: 'Paid',
    icon: CheckCircle2,
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    note: 'Settled by the platform.',
  },
  cancelled: {
    label: 'Cancelled',
    icon: XCircle,
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    note: 'No payout is due for this order.',
  },
};

const ORDER_STATUS_LABEL = {
  payment_pending: 'Payment Pending',
  placed: 'Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

export default function PayoutDetailsPage({ payoutId, onBack }) {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadPayout = useCallback(async () => {
    if (!payoutId) return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/api/payouts/my/${payoutId}`);
      setPayload(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payout details.');
    } finally {
      setLoading(false);
    }
  }, [payoutId]);

  useEffect(() => {
    loadPayout();
  }, [loadPayout]);

  useEffect(() => {
    setPageMeta({
      title: payload?.entry?.orderNumber
        ? `Bazardoot - Payout ${payload.entry.orderNumber}`
        : 'Bazardoot - Payout Details',
      description: 'Complete payout and order breakdown for your Bazardoot settlement.',
      keywords: 'bazardoot, payout details, settlement, commission',
    });
  }, [payload?.entry?.orderNumber]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-500 dark:text-slate-400 text-sm">
        Loading payout details...
      </div>
    );
  }

  if (!payload?.entry) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-20 space-y-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">Payout not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
        >
          Back to My Payments
        </button>
      </div>
    );
  }

  const { entry, order, breakdown, history, auditTrail } = payload;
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
        note:
          entry.status === 'paid'
            ? 'This recovery has been settled with the platform.'
            : 'A return on an already-paid payout raised this recovery against your account.',
      }
    : baseMeta;
  const StatusIcon = meta.icon;
  const commission = breakdown?.commission || {};
  const adjustments = breakdown?.adjustments || {};
  const returnRows = Array.isArray(breakdown?.returns) ? breakdown.returns : [];
  const recovery = breakdown?.recovery || {};
  const platform = breakdown?.platform || {};

  const money = (value) => `₹${Number(value || 0).toFixed(2)}`;
  const roleLabel =
    entry.payeeRole === 'delivery_partner'
      ? 'Delivery Partner'
      : entry.payeeRole
        ? entry.payeeRole.charAt(0).toUpperCase() + entry.payeeRole.slice(1)
        : 'Partner';

  const breakdownLines = [
    { label: 'Goods value (sell price × qty)', value: breakdown?.goodsGross, tone: 'default' },
    { label: 'Offer discounts', value: -(breakdown?.offerDiscountTotal || 0), tone: 'muted' },
    { label: 'Coupon discount', value: -(breakdown?.couponDiscount || 0), tone: 'muted' },
    { label: 'Net goods value', value: breakdown?.netGoods, tone: 'strong' },
    {
      label: 'GST included (collected & remitted by seller)',
      value: breakdown?.gstAmount,
      tone: 'muted',
      hint: order?.taxType === 'intra_state' ? 'CGST + SGST' : 'IGST',
    },
  ];

  if (isRecovery) {
    breakdownLines.length = 0;
    breakdownLines.push(
      {
        label: `Returned goods refunded${recovery.returnNumber ? ` (${recovery.returnNumber})` : ''}`,
        value: recovery.refundAmount || 0,
        tone: 'default',
      },
      {
        label: 'Commission reversed (credited back to you)',
        value: -(recovery.commissionReversal || 0),
        tone: 'negative',
      },
      {
        label: 'Full shipping borne by seller (not just your shipping share)',
        value: recovery.shippingPenalty || 0,
        tone: 'default',
      },
      {
        label: 'Total recovery payable by you',
        value: entry.amount,
        tone: 'total',
      }
    );
  } else if (entry.payeeRole === 'seller') {
    breakdownLines.push(
      {
        label: `Platform commission${
          commission.type === 'percent' ? ` (${commission.value}%)` : ''
        }`,
        value: -(commission.amount || 0),
        tone: 'negative',
      },
      {
        label: 'Shipping contribution (as configured on products)',
        value: -(breakdown?.shippingDeduction || 0),
        tone: 'negative',
      }
    );
    if (adjustments?.shippingPenaltyApplied) {
      breakdownLines.push({
        label: 'Return shipping penalty (full shipping borne by seller)',
        value: -Number(adjustments?.shippingPenalty || 0),
        tone: 'negative',
      });
    }
    if (returnRows.length > 0) {
      const totalReturnDeduction = returnRows.reduce(
        (sum, row) => sum + Number(row.deduction || 0),
        0
      );
      breakdownLines.push({
        label: `Return adjustments (${returnRows.length})`,
        value: -totalReturnDeduction,
        tone: 'negative',
      });
    }
    breakdownLines.push({
      label: 'Net payout to you',
      value: entry.amount,
      tone: 'total',
    });
  } else {
    breakdownLines.push(
      {
        label: `Your commission${
          commission.type === 'percent' ? ` (${commission.value}%)` : ' (flat)'
        }`,
        value: commission.amount || 0,
        tone: 'positive',
      },
      { label: 'Net payout to you', value: entry.amount, tone: 'total' }
    );
  }

  const toneClass = (tone) => {
    if (tone === 'strong') return 'font-bold text-slate-900 dark:text-white';
    if (tone === 'total')
      return 'font-extrabold text-emerald-700 dark:text-emerald-400 border-t border-slate-200 dark:border-slate-700 pt-2';
    if (tone === 'negative') return 'text-rose-600 dark:text-rose-400';
    if (tone === 'positive') return 'text-emerald-600 dark:text-emerald-400';
    if (tone === 'muted') return 'text-slate-500 dark:text-slate-400';
    return 'text-slate-700 dark:text-slate-200';
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-violet-500" />
              {roleLabel} {isRecovery ? 'Recovery' : 'Payout'}
              <span className="font-mono text-slate-500 dark:text-slate-400 text-sm">
                {entry.orderNumber || ''}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {new Date(entry.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold uppercase ${meta.badge}`}>
            <StatusIcon className="w-4 h-4" />
            {meta.label}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>
          <button
            type="button"
            onClick={loadPayout}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Status banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 flex items-start gap-3">
        <StatusIcon className="w-5 h-5 mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {isRecovery ? 'Recovery amount' : 'Payout amount'}: {money(entry.amount)}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{meta.note}</p>
          {entry.referenceNumber && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Payment reference: <span className="font-mono font-bold">{entry.referenceNumber}</span>
            </p>
          )}
          {entry.paidAt && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isRecovery ? 'Settled' : 'Paid'} on {new Date(entry.paidAt).toLocaleString('en-IN')}
            </p>
          )}
          {entry.eligibleAt && entry.status !== 'paid' && !isRecovery && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Eligible from {new Date(entry.eligibleAt).toLocaleString('en-IN')}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* Payout breakout */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-sky-500" />
              {isRecovery ? 'Recovery Breakout' : 'Payout Breakout'}
            </h3>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {isRecovery
                ? 'Return recovery after payout'
                : order?.taxType === 'intra_state'
                  ? 'Intra-state (CGST+SGST)'
                  : 'Inter-state (IGST)'}
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {breakdownLines.map((line, index) => (
              <div key={index} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <p className={`text-xs ${toneClass(line.tone)}`}>{line.label}</p>
                  {line.hint && (
                    <p className="text-[10px] text-slate-400">{line.hint}</p>
                  )}
                </div>
                <p className={`text-xs shrink-0 ${toneClass(line.tone)}`}>{money(line.value)}</p>
              </div>
            ))}
          </div>

          {!isRecovery && entry.payeeRole === 'seller' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5">
                <p className="text-[10px] uppercase font-bold text-slate-400">Total shipping</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {money(breakdown?.totalShippingCharge)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5">
                <p className="text-[10px] uppercase font-bold text-slate-400">Customer paid shipping</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {money(breakdown?.customerShippingPayable)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5">
                <p className="text-[10px] uppercase font-bold text-slate-400">Taxable value</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {money(breakdown?.taxableValue)}
                </p>
              </div>
            </div>
          )}

          {!isRecovery && entry.payeeRole === 'seller' && platform?.platformNet !== undefined && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Platform retains {money(platform.sellerCommission)} seller commission and funds{' '}
              {money(platform.franchiseCommission)} franchise + {money(platform.deliveryCommission)} delivery commission.
            </p>
          )}
        </div>

        {/* Order summary */}
        <div className="xl:col-span-2 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-indigo-500" />
              Order Details
            </h3>
            {order ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Order number</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {order.orderNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Order status</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {ORDER_STATUS_LABEL[order.orderStatus] || order.orderStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Placed</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {new Date(order.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Delivered</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {order.deliveredAt
                      ? new Date(order.deliveredAt).toLocaleString('en-IN')
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Payment</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 uppercase">
                    <CreditCard className="w-3.5 h-3.5" />
                    {order.paymentMethod} • {order.paymentStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Order value</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {money(order.grandTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Delivery partner</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {order.deliveryPartnerName || 'Not assigned'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">Order no longer available.</p>
            )}
          </div>

          {order?.deliveryAddress && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-500" />
                Delivery Address
              </h3>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {order.deliveryAddress.fullName}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {[
                  order.deliveryAddress.addressLine1,
                  order.deliveryAddress.addressLine2,
                  order.deliveryAddress.landmark,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {[order.deliveryAddress.city, order.deliveryAddress.district, order.deliveryAddress.state]
                  .filter(Boolean)
                  .join(', ')}{' '}
                {order.deliveryAddress.pincode}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {order.deliveryAddress.phone}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Items */}
      {order?.items?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Truck className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Order Items</h3>
          </div>
          <div className="overflow-x-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Product</th>
                  <th className="py-2.5 px-4 hidden sm:table-cell">Qty</th>
                  <th className="py-2.5 px-4 hidden md:table-cell">Unit Price</th>
                  <th className="py-2.5 px-4 hidden lg:table-cell">GST</th>
                  <th className="py-2.5 px-4 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {order.items.map((item, index) => (
                  <tr key={index} className="even:bg-slate-50 dark:even:bg-slate-800/50">
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{item.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.sku || ''} {item.variantName ? `• ${item.variantName}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:hidden">
                        Qty {item.quantity} × {money(item.unitPriceAfterOffer)}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 hidden sm:table-cell">{item.quantity}</td>
                    <td className="py-2.5 px-4 hidden md:table-cell">{money(item.unitPriceAfterOffer)}</td>
                    <td className="py-2.5 px-4 hidden lg:table-cell">
                      {item.gstRate}% ({money(item.gstAmount)})
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                      {money(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Timeline / audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-500" />
            Payout Timeline
          </h3>
          <div className="space-y-3">
            {(history || []).map((step, index) => (
              <div key={index} className="flex items-start gap-2.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 capitalize">
                    {String(step.status || '').replace(/_/g, ' ')}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{step.note}</p>
                  <p className="text-[10px] text-slate-400">
                    {step.at ? new Date(step.at).toLocaleString('en-IN') : ''}
                    {step.actorRole ? ` • ${step.actorRole}` : ''}
                  </p>
                </div>
              </div>
            ))}
            {(!history || history.length === 0) && (
              <p className="text-xs text-slate-500 dark:text-slate-400">No timeline entries yet.</p>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-500" />
            Audit Trail
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {(auditTrail || []).map((row, index) => (
              <div
                key={row._id || index}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-slate-700 dark:text-slate-200">
                    {String(row.action || '').replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(row.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.message}</p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span>by {row.actorRole || 'system'}</span>
                  {row.amount !== undefined && <span>• {money(row.amount)}</span>}
                </div>
              </div>
            ))}
            {(!auditTrail || auditTrail.length === 0) && (
              <p className="text-xs text-slate-500 dark:text-slate-400">No audit entries yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Return adjustments detail */}
      {returnRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-rose-500" />
            Return Adjustments
          </h3>
          <div className="space-y-2">
            {returnRows.map((row, index) => (
              <div
                key={row.returnId || index}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 p-2.5 text-[11px]"
              >
                <span className="font-bold text-rose-700 dark:text-rose-300">
                  {row.returnNumber || 'Return'}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Refund {money(row.refundAmount)} • Commission reversed{' '}
                  {money(row.commissionReversal)} • Shipping penalty {money(row.shippingPenalty)}
                </span>
                <span className="font-extrabold text-rose-700 dark:text-rose-300">
                  −{money(row.deduction)}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Percent className="w-3.5 h-3.5" />
            For a returned order the seller bears the full shipping charge, not only the product shipping percentage.
          </p>
        </div>
      )}

      {/* Footer note */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <Hash className="w-3.5 h-3.5 mt-0.5" />
        <span>
          Payouts are approved automatically every midnight once the order is delivered and its return
          window (plus a 3 day cooling-off period) has closed. Bank/UPI settlement is then released by
          the platform and the payment reference appears here.
        </span>
      </div>
    </div>
  );
}
