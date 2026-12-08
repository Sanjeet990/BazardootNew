import { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

const STANDARD_STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];

export default function OrdersPage({ verifyOrderId = '', onBackToStore }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - My Orders',
      description: 'View your Bazardoot order history, timeline, and payment status.',
      keywords: 'bazardoot, orders, order history, timeline',
    });
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/orders/my', { params: { page, limit: 15 } });
      setOrders(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (verifyOrderId) {
      apiClient
        .post(`/api/orders/${verifyOrderId}/verify-payment`)
        .then((res) => {
          if (res.data?.verified) {
            toast.success('Payment verified and order confirmed!');
          } else {
            toast.info('Payment status updated.');
          }
        })
        .catch(() => {})
        .finally(() => fetchOrders());
    } else {
      fetchOrders();
    }
  }, [verifyOrderId, fetchOrders]);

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
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">My Orders</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track your orders, delivery timeline, and payment details.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Store</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-sky-500" />
          <span className="text-xs font-semibold">Loading your orders...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
          <Package className="w-10 h-10 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            You haven&apos;t placed any orders yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const isTerminalNegative = ['rejected', 'cancelled'].includes(ord.orderStatus);
            const currentStepIdx = STANDARD_STEPS.indexOf(ord.orderStatus);
            const canCancel = ['placed', 'confirmed', 'packed'].includes(ord.orderStatus);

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
                        ord.paymentStatus === 'paid'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                      }`}
                    >
                      {ord.paymentStatus === 'paid' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span className="uppercase">
                        {ord.paymentMethod} • {ord.paymentStatus}
                      </span>
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        isTerminalNegative
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          : 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {ord.orderStatus}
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
                          </p>
                        </div>
                        <span className="font-extrabold text-slate-900 dark:text-white shrink-0">
                          ₹{it.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Order Timeline Stepper */}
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

                    {/* Detailed Status History */}
                    {Array.isArray(ord.statusHistory) && ord.statusHistory.length > 0 && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                        {ord.statusHistory.map((h, hIdx) => (
                          <div key={hIdx} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-700 dark:text-slate-300">
                              <strong className="uppercase">{h.status}</strong>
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

                  {/* Footer Totals + Cancel Order */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-slate-500 dark:text-slate-400">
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

                    <div className="flex items-center gap-3">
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
        </div>
      )}

      {/* Cancel Order Modal */}
      {cancelTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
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

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Cancellation Reason (Optional)
                </label>
                <textarea
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Ordered by mistake..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
    </div>
  );
}
