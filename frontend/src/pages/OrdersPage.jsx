import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Package,
  RefreshCw,
  CheckCircle2,
  Clock,
  Zap,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  XCircle,
  X,
  RotateCcw,
  CreditCard,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { launchCashfreeCheckout } from '../utils/cashfreeSdk';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';

const STANDARD_STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];

const RETURN_REASONS = [
  'Damaged or defective product',
  'Wrong item delivered',
  'Quality not as expected',
  'Size or variant issue',
  'Missing parts or accessories',
  'Other',
];

function getEligibleReturnItems(order, existingReturns = []) {
  if (!order || order.orderStatus !== 'delivered' || !order.deliveredAt) return [];
  // Admin released payout early -> return window closed for the customer.
  if (order.payoutReleasedEarlyAt) return [];
  const deliveredMs = new Date(order.deliveredAt).getTime();
  if (!Number.isFinite(deliveredMs)) return [];
  const nowMs = Date.now();

  const returnedQtyMap = new Map();
  for (const ret of existingReturns) {
    if (String(ret.orderId) !== String(order._id) || ret.status === 'rejected') continue;
    for (const ri of ret.items || []) {
      const key = `${ri.productId}__${ri.variantId || ''}`;
      returnedQtyMap.set(key, (returnedQtyMap.get(key) || 0) + Number(ri.quantity || 0));
    }
  }

  const eligible = [];
  for (const it of order.items || []) {
    const days = Number(it.returnWindowDays ?? 0);
    if (!it.isReturnable || days <= 0) continue;
    const deadlineMs = deliveredMs + days * 24 * 60 * 60 * 1000;
    if (nowMs > deadlineMs) continue;

    const key = `${it.productId}__${it.variantId || ''}`;
    const remainingQty = Number(it.quantity || 1) - (returnedQtyMap.get(key) || 0);
    if (remainingQty <= 0) continue;

    eligible.push({
      ...it,
      remainingQty,
      deadlineDate: new Date(deadlineMs),
    });
  }
  return eligible;
}

export default function OrdersPage({ verifyOrderId = '', onBackToStore }) {
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'returns'
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [repayingOrderId, setRepayingOrderId] = useState(null);
  const lastVerifiedHashRef = useRef('');

  // Return Request Modal state
  const [returnTargetOrder, setReturnTargetOrder] = useState(null);
  const [returnSelections, setReturnSelections] = useState({}); // key -> { checked, qty }
  const [returnType, setReturnType] = useState('refund');
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
  const [returnDescription, setReturnDescription] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - My Orders & Returns',
      description: 'View your Bazardoot order history, timeline, and return requests.',
      keywords: 'bazardoot, orders, returns, timeline',
    });
  }, []);

  const fetchOrdersAndReturns = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, retRes] = await Promise.all([
        apiClient.get('/api/orders/my', { params: { page: activeTab === 'orders' ? page : 1, limit: 15 } }),
        apiClient.get('/api/returns/my', { params: { page: activeTab === 'returns' ? page : 1, limit: 15 } }),
      ]);
      setOrders(ordRes.data?.data || []);
      setReturns(retRes.data?.data || []);
      if (activeTab === 'orders' && ordRes.data?.pagination) {
        setPagination(ordRes.data.pagination);
      } else if (activeTab === 'returns' && retRes.data?.pagination) {
        setPagination(retRes.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, activeTab]);

  useEffect(() => {
    if (verifyOrderId) {
      const hashKey = typeof window !== 'undefined' ? window.location.hash : verifyOrderId;
      if (lastVerifiedHashRef.current === hashKey) {
        return;
      }
      lastVerifiedHashRef.current = hashKey;

      const paymentFailed =
        typeof window !== 'undefined' && window.location.hash.includes('payment_failed=1');
      const toastId = `verify-order-${verifyOrderId}`;
      apiClient
        .post(`/api/orders/${verifyOrderId}/verify-payment`, { paymentFailed })
        .then((res) => {
          if (res.data?.verified) {
            toast.success('Payment verified and order placed!', { toastId });
          } else if (res.data?.paymentStatus === 'failed') {
            toast.error('Payment failed. You can retry payment from your orders.', { toastId });
          } else {
            toast.info('Payment status updated.', { toastId });
          }
        })
        .catch(() => {})
        .finally(() => fetchOrdersAndReturns());
    } else {
      lastVerifiedHashRef.current = '';
      fetchOrdersAndReturns();
    }
  }, [verifyOrderId, fetchOrdersAndReturns]);

  const handleRepay = async (order) => {
    setRepayingOrderId(order._id);
    try {
      const res = await apiClient.post(`/api/orders/${order._id}/repay`);
      const { payment } = res.data?.data || {};
      if (order.paymentMethod === 'cashfree' && payment?.paymentSessionId) {
        await launchCashfreeCheckout({
          orderId: order._id,
          paymentSessionId: payment.paymentSessionId,
          mode: payment.mode,
        });
        return;
      }
      toast.info('Payment session created.');
      fetchOrdersAndReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to initiate repayment.');
    } finally {
      setRepayingOrderId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await apiClient.post(`/api/orders/${cancelTarget._id}/cancel`, {
        note: cancelReason.trim() || 'Cancelled by customer',
      });
      toast.success(res.data?.message || 'Order cancelled successfully.');
      setCancelTarget(null);
      setCancelReason('');
      fetchOrdersAndReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  const openReturnModal = (order, eligibleItems) => {
    const init = {};
    eligibleItems.forEach((it, idx) => {
      const key = `${it.productId}__${it.variantId || ''}`;
      init[key] = { checked: idx === 0, qty: it.remainingQty };
    });
    setReturnSelections(init);
    setReturnType('refund');
    setReturnReason(RETURN_REASONS[0]);
    setReturnDescription('');
    setReturnTargetOrder({ order, eligibleItems });
  };

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!returnTargetOrder) return;
    const selectedItems = returnTargetOrder.eligibleItems
      .filter((it) => returnSelections[`${it.productId}__${it.variantId || ''}`]?.checked)
      .map((it) => ({
        productId: it.productId,
        variantId: it.variantId || null,
        quantity: returnSelections[`${it.productId}__${it.variantId || ''}`]?.qty || 1,
      }));

    if (selectedItems.length === 0) {
      toast.warning('Please select at least one item to return.');
      return;
    }

    setSubmittingReturn(true);
    try {
      const res = await apiClient.post('/api/returns', {
        orderId: returnTargetOrder.order._id,
        items: selectedItems,
        returnType,
        reason: returnReason,
        description: returnDescription.trim(),
      });
      toast.success(res.data?.message || 'Return request submitted!');
      setReturnTargetOrder(null);
      setActiveTab('returns');
      setPage(1);
      fetchOrdersAndReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit return request.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            My Orders & Returns
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track your orders, delivery timeline, and return requests.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'orders'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('returns');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'returns'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Returns ({returns.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Store</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-sky-500" />
          <span className="text-xs font-semibold">Loading...</span>
        </div>
      ) : activeTab === 'orders' ? (
        orders.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
            <Package className="w-10 h-10 mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              You haven&apos;t placed any orders yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const isTerminalNegative = ['rejected', 'cancelled', 'failed'].includes(ord.orderStatus);
              const isPaymentPending = ord.orderStatus === 'payment_pending';
              const currentStepIdx = STANDARD_STEPS.indexOf(ord.orderStatus);
              const canCancel = ['payment_pending', 'placed', 'confirmed', 'packed'].includes(ord.orderStatus);
              const canRepay =
                ord.paymentMethod !== 'cod' &&
                ord.paymentStatus !== 'paid' &&
                (['failed', 'payment_pending'].includes(ord.orderStatus) || ord.paymentStatus === 'failed');
              const eligibleReturnItems = getEligibleReturnItems(ord, returns);
              const latestDeadline = eligibleReturnItems.reduce(
                (max, it) => (it.deadlineDate > max ? it.deadlineDate : max),
                new Date(0)
              );

              return (
                <div
                  key={ord._id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
                >
                  {/* Header */}
                  <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-extrabold text-slate-900 dark:text-white font-mono">
                        {ord.orderNumber}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {new Date(ord.createdAt).toLocaleString()}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Seller: {ord.sellerName}
                      </span>
                      {ord.isQuickOrder && (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                          <Zap className="w-3 h-3" />
                          <span>Quick</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          ord.paymentStatus === 'paid' || ord.paymentStatus === 'refunded'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : ord.paymentStatus === 'failed'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                        }`}
                      >
                        {ord.paymentStatus === 'paid' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : ord.paymentStatus === 'failed' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <PaymentGatewayLogo gatewayId={ord.paymentMethod} name={ord.paymentMethod} size="xs" />
                        <span className="uppercase">
                          {ord.paymentMethod} • {ord.paymentStatus}
                        </span>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          isTerminalNegative
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                            : isPaymentPending
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {ord.orderStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    {/* Items */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(ord.items || []).map((it, idx) => (
                        <div key={idx} className="py-2 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {it.name} {it.variantName ? `(${it.variantName})` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Qty: {it.quantity} × ₹{it.unitPriceAfterOffer}
                              {it.isReturnable && it.returnWindowDays > 0
                                ? ` • ${it.returnWindowDays}-day returnable`
                                : ' • Non-returnable'}
                            </p>
                          </div>
                          <span className="font-extrabold text-slate-900 dark:text-white shrink-0">
                            ₹{it.lineTotal}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Order Timeline */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Order Timeline
                      </p>

                      {!isTerminalNegative ? (
                        <div className="grid grid-cols-5 gap-1">
                          {STANDARD_STEPS.map((st, idx) => {
                            const done = currentStepIdx >= idx;
                            return (
                              <div key={st} className="flex flex-col items-center text-center space-y-1">
                                <div
                                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                    done
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                                </div>
                                <span
                                  className={`text-[10px] font-bold capitalize ${
                                    done ? 'text-slate-900 dark:text-white' : 'text-slate-400'
                                  }`}
                                >
                                  {st}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                          <XCircle className="w-4 h-4" />
                          <span className="uppercase">Order {ord.orderStatus}</span>
                        </div>
                      )}

                      {Array.isArray(ord.statusHistory) && ord.statusHistory.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                          {[...ord.statusHistory]
                            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
                            .map((h, hIdx) => (
                              <div key={hIdx} className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-slate-700 dark:text-slate-300">
                                  <strong className="uppercase">{String(h.status || '').replace(/_/g, ' ')}</strong>
                                  {h.note ? ` — ${h.note}` : ''}
                                </span>
                                <span className="text-slate-400 shrink-0">
                                  {new Date(h.updatedAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Totals + Cancel / Return Buttons */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="text-slate-500 dark:text-slate-400 space-y-0.5">
                        <div>
                          <span>Shipping ({ord.shippingModeName}): </span>
                          <strong className="text-slate-800 dark:text-slate-200">
                            {ord.customerShippingPayable === 0 ? 'FREE' : `₹${ord.customerShippingPayable}`}
                          </strong>
                          {ord.couponCode && (
                            <span className="ml-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                              Coupon {ord.couponCode}: -₹{ord.couponDiscount}
                            </span>
                          )}
                        </div>
                        {eligibleReturnItems.length > 0 && (
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            Return window open until {latestDeadline.toLocaleDateString()}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        {canRepay && (
                          <button
                            type="button"
                            disabled={repayingOrderId === ord._id}
                            onClick={() => handleRepay(ord)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors disabled:opacity-50"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{repayingOrderId === ord._id ? 'Opening...' : 'Repay Now'}</span>
                          </button>
                        )}
                        {eligibleReturnItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openReturnModal(ord, eligibleReturnItems)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Return Item(s)</span>
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelReason('');
                              setCancelTarget(ord);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 text-xs font-bold transition-colors"
                          >
                            Cancel Order
                          </button>
                        )}
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Total: ₹{ord.grandTotal}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : returns.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
          <RotateCcw className="w-10 h-10 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No return requests yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => (
            <div
              key={ret._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-extrabold font-mono text-slate-900 dark:text-white">
                    {ret.returnNumber}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Order: <strong className="font-mono">{ret.orderNumber}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {new Date(ret.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold uppercase">
                    {ret.returnType}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      ret.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        : ['refunded', 'replaced', 'approved'].includes(ret.status)
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                    }`}
                  >
                    {ret.status.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {(ret.items || []).map((it, i) => (
                  <div key={i} className="py-1.5 flex justify-between">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {it.name} {it.variantName ? `(${it.variantName})` : ''} × {it.quantity}
                    </span>
                    <span className="font-bold">₹{it.lineTotal}</span>
                  </div>
                ))}
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400">
                <strong>Reason:</strong> {ret.reason}
                {ret.description ? ` — ${ret.description}` : ''}
              </div>

              {Array.isArray(ret.statusHistory) && ret.statusHistory.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1 text-[11px]">
                  {ret.statusHistory.map((h, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <span>
                        <strong className="uppercase">{h.status.replace('_', ' ')}</strong>
                        {h.note ? ` — ${h.note}` : ''}
                      </span>
                      <span className="text-slate-400 shrink-0">{new Date(h.updatedAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end text-sm font-extrabold text-slate-900 dark:text-white">
                Refund Value: ₹{ret.refundAmount}
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {pagination.page} of {pagination.totalPages}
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
      )}

      {/* Cancel Order Modal */}
      {cancelTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Cancel Order ({cancelTarget.orderNumber})
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Are you sure you want to cancel this order? This action cannot be undone.
              </p>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Cancellation reason (optional)"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleConfirmCancel}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Return Request Modal */}
      {returnTargetOrder &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <form
              onSubmit={handleSubmitReturn}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Request Return ({returnTargetOrder.order.orderNumber})
                </h3>
                <button
                  type="button"
                  onClick={() => setReturnTargetOrder(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Select Item(s) to Return
                </p>
                {returnTargetOrder.eligibleItems.map((it) => {
                  const key = `${it.productId}__${it.variantId || ''}`;
                  const sel = returnSelections[key] || { checked: false, qty: 1 };
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
                    >
                      <label className="flex items-start space-x-2.5 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={sel.checked}
                          onChange={(e) =>
                            setReturnSelections({
                              ...returnSelections,
                              [key]: { ...sel, checked: e.target.checked },
                            })
                          }
                          className="mt-0.5 text-sky-600"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {it.name} {it.variantName ? `(${it.variantName})` : ''}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Returnable until {it.deadlineDate.toLocaleDateString()}
                          </p>
                        </div>
                      </label>
                      {sel.checked && it.remainingQty > 1 && (
                        <select
                          value={sel.qty}
                          onChange={(e) =>
                            setReturnSelections({
                              ...returnSelections,
                              [key]: { ...sel, qty: Number(e.target.value) },
                            })
                          }
                          className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                        >
                          {Array.from({ length: it.remainingQty }, (_, i) => i + 1).map((q) => (
                            <option key={q} value={q}>
                              Qty: {q}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Resolution Type
                  </label>
                  <select
                    value={returnType}
                    onChange={(e) => setReturnType(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="refund">Refund</option>
                    <option value="replacement">Replacement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Reason *
                  </label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {RETURN_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Additional Details (Optional)
                </label>
                <textarea
                  rows={2}
                  value={returnDescription}
                  onChange={(e) => setReturnDescription(e.target.value)}
                  placeholder="Describe the issue..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTargetOrder(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingReturn ? 'Submitting...' : 'Submit Return Request'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
