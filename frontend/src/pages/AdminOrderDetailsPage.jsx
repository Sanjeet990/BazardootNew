import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Package,
  MapPin,
  Store,
  Truck,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Save,
  Printer,
  QrCode,
  Bike,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../atoms/authAtom';
import apiClient from '../utils/apiClient';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';
import { setPageMeta } from '../utils/seo';
import { printOrderInvoice, printPackingLabel } from '../utils/orderPrint';

export default function AdminOrderDetailsPage({ orderId, onBack }) {
  const { user, activeRole } = useAuth();
  const role = activeRole || (user?.roles?.includes('super_admin') ? 'super_admin' : user?.roles?.[0]) || '';
  // Support agents can inspect orders read-only.
  const isReadOnly = role === 'customer_support_agent';
  const isSeller = role === 'seller';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nextStatus, setNextStatus] = useState('placed');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [selectedDeliveryPartnerId, setSelectedDeliveryPartnerId] = useState('');
  const [releaseConfirmOpen, setReleaseConfirmOpen] = useState(false);
  const [releasingPayout, setReleasingPayout] = useState(false);

  const loadDeliveryPartners = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/users', {
        params: { role: 'delivery_partner', limit: 100, search: '' },
      });
      const payload = res.data?.data;
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.users)
          ? payload.users
          : [];
      setDeliveryPartners(list.filter((p) => p.isActive !== false));
    } catch (err) {
      // Non-fatal: the order can still be updated without assigning a partner.
      console.error('loadDeliveryPartners error:', err.message);
    }
  }, []);

  useEffect(() => {
    loadDeliveryPartners();
  }, [loadDeliveryPartners]);

  const canManagePayoutRelease = ['super_admin', 'admin', 'customer_support_manager'].includes(role);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/api/orders/${orderId}`);
      const o = res.data?.data;
      setOrder(o);
      if (o) {
        const loadedStatus = o.orderStatus || 'placed';
        const isSellerRole = role === 'seller';
        const sellerAllowed = ['confirmed', 'packed', 'shipped', 'rejected', 'failed'];
        if (isSellerRole) {
          if (loadedStatus === 'shipped') setNextStatus('failed');
          else if (sellerAllowed.includes(loadedStatus)) setNextStatus(loadedStatus);
          else setNextStatus('confirmed');
        } else {
          setNextStatus(loadedStatus);
        }
        setPaymentStatus(o.paymentStatus || 'pending');
        setSelectedDeliveryPartnerId(o.deliveryPartnerId ? String(o.deliveryPartnerId) : '');
        setPageMeta({
          title: `Bazardoot - Order ${o.orderNumber}`,
          description: `View and manage order ${o.orderNumber}.`,
          keywords: 'bazardoot, order details',
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load order details.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleReleasePayoutEarly = async () => {
    if (!order?._id) return;
    setReleasingPayout(true);
    try {
      const res = await apiClient.post(`/api/payouts/release-order/${order._id}`);
      toast.success(res.data?.message || 'Payout released early.');
      setReleaseConfirmOpen(false);
      await loadOrder();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to release payout early.');
    } finally {
      setReleasingPayout(false);
    }
  };

  const handleUpdateStatus = async (overrideStatus = null) => {
    const targetStatus = overrideStatus || nextStatus;
    if (['rejected', 'cancelled', 'failed'].includes(String(targetStatus)) && !statusNote.trim()) {
      toast.error(`Please enter a reason before marking this order as ${targetStatus}.`);
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/orders/${orderId}/status`, {
        orderStatus: targetStatus,
        paymentStatus,
        note: statusNote.trim(),
        deliveryPartnerId: selectedDeliveryPartnerId || '',
      });
      toast.success(res.data?.message || 'Order status updated.');
      setStatusNote('');
      loadOrder();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading order details...</span>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Order not found.</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold">
          Back to Orders
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-5 max-w-6xl w-full mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-mono">
              Order {order.orderNumber}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Placed on {new Date(order.createdAt).toLocaleString()} • Status:{' '}
              <strong
                className={`uppercase ${
                  order.orderStatus === 'failed' || order.orderStatus === 'rejected'
                    ? 'text-rose-600 dark:text-rose-400'
                    : order.orderStatus === 'payment_pending'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              >
                {order.orderStatus.replace(/_/g, ' ')}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              printOrderInvoice(order).catch((err) =>
                toast.error(err.message || 'Unable to open invoice print window.')
              )
            }
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Invoice</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printPackingLabel(order).catch((err) =>
                toast.error(err.message || 'Unable to open packing label print window.')
              )
            }
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Print Label (QR)</span>
          </button>
          {!isReadOnly && order.orderStatus === 'placed' && !(isSeller && order.orderStatus === 'shipped') && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdateStatus('confirmed')}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve</span>
            </button>
          )}
          {!isReadOnly &&
            !['rejected', 'delivered', 'cancelled', 'failed'].includes(order.orderStatus) &&
            !(isSeller && order.orderStatus === 'shipped') && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdateStatus('rejected')}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 text-xs font-bold"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Reject</span>
            </button>
          )}
          {isSeller && order.orderStatus === 'shipped' && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
              In transit: you can only mark this order as Failed (with reason).
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Items, Pricing, Timeline */}
        <div className="lg:col-span-8 space-y-5">
          {/* Items List */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Package className="w-4 h-4 text-sky-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Products Ordered ({order.items?.length || 0})
              </h3>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(order.items || []).map((it, idx) => (
                <div key={idx} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {it.name} {it.variantName ? `— ${it.variantName}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      SKU: {it.sku || '—'} • Qty: {it.quantity} × ₹{it.unitPriceAfterOffer}
                      {it.offerName ? ` (Offer: ${it.offerName}, -₹${it.offerDiscount}/unit)` : ''}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      GST ({it.gstRate}% {it.isGstInclusive ? 'Incl.' : 'Excl.'}): ₹{it.gstAmount}
                      {order.taxType === 'intra_state'
                        ? ` (CGST ₹${Number(it.cgstAmount || 0).toFixed(2)} + SGST ₹${Number(it.sgstAmount || 0).toFixed(2)})`
                        : order.taxType === 'inter_state'
                        ? ` (IGST ₹${Number(it.igstAmount ?? it.gstAmount ?? 0).toFixed(2)})`
                        : ''}
                      {' • '}Commission: ₹{it.platformCommissionTotal}
                    </p>
                  </div>
                  <span className="font-extrabold text-slate-900 dark:text-white shrink-0">
                    ₹{it.lineTotal}
                  </span>
                </div>
              ))}
            </div>

            {/* Pricing Breakdown */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Items Subtotal</span>
                <span className="font-bold">₹{order.itemsSubtotal}</span>
              </div>
              {order.offerDiscountTotal > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Offer Discounts</span>
                  <span className="font-bold">-₹{order.offerDiscountTotal}</span>
                </div>
              )}
              {order.couponCode && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Coupon ({order.couponCode})</span>
                  <span className="font-bold">-₹{order.couponDiscount}</span>
                </div>
              )}
              {order.taxType === 'intra_state' ? (
                <>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                    <span>CGST (same state)</span>
                    <span>₹{Number(order.cgstTotal || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                    <span>SGST (same state)</span>
                    <span>₹{Number(order.sgstTotal || 0).toFixed(2)}</span>
                  </div>
                </>
              ) : order.taxType === 'inter_state' ? (
                <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                  <span>IGST (inter-state)</span>
                  <span>₹{Number(order.igstTotal ?? order.gstTotal ?? 0).toFixed(2)}</span>
                </div>
              ) : (
                <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                  <span>GST Included/Applied</span>
                  <span>₹{Number(order.gstTotal || 0).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Total Shipping ({order.shippingModeName} • {order.shippingScope})</span>
                <span className="font-bold">₹{order.totalShippingCharge}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                <span>Seller Shipping Contribution</span>
                <span>₹{order.sellerShippingContribution}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Customer Shipping Payable</span>
                <span className="font-bold">
                  {order.customerShippingPayable === 0 ? 'FREE' : `₹${order.customerShippingPayable}`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>Grand Total</span>
                <span>₹{order.grandTotal}</span>
              </div>
            </div>
          </div>

          {/* Order Timeline */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Clock className="w-4 h-4 text-sky-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Order Timeline</h3>
            </div>

            <div className="space-y-3">
              {[...(order.statusHistory || [])]
                .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
                .map((step, i) => {
                  const st = String(step.status || '').toLowerCase();
                  const dotCls =
                    st === 'failed' || st === 'rejected'
                      ? 'bg-rose-500'
                      : st === 'payment_pending'
                      ? 'bg-amber-500'
                      : st === 'delivered' || st === 'placed'
                      ? 'bg-emerald-500'
                      : 'bg-sky-500';
                  return (
                    <div key={i} className="flex items-start space-x-3 text-xs">
                      <div className={`w-2.5 h-2.5 rounded-full ${dotCls} mt-1.5 shrink-0`} />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold uppercase text-slate-900 dark:text-white">
                            {st.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(step.updatedAt).toLocaleString()}
                          </span>
                        </div>
                        {step.note && <p className="text-slate-600 dark:text-slate-300">{step.note}</p>}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right: Update Status, Delivery Address, Seller, Payment */}
        <div className="lg:col-span-4 space-y-5">
          {/* Update Order Status */}
          {!isReadOnly && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
              Update Order Status
            </h3>
            {(() => {
              const sellerShippedLock = isSeller && String(order.orderStatus) === 'shipped';
              const reasonRequired = ['rejected', 'cancelled', 'failed'].includes(String(nextStatus));
              const statusOptions = isSeller
                ? (sellerShippedLock
                    ? [{ value: 'failed', label: 'Failed' }]
                    : [
                        { value: 'confirmed', label: 'Confirmed / Approved' },
                        { value: 'packed', label: 'Packed' },
                        { value: 'shipped', label: 'Shipped' },
                        { value: 'rejected', label: 'Rejected' },
                        { value: 'failed', label: 'Failed' },
                      ])
                : [
                    { value: 'payment_pending', label: 'Payment Pending' },
                    { value: 'placed', label: 'Placed' },
                    { value: 'confirmed', label: 'Confirmed / Approved' },
                    { value: 'packed', label: 'Packed' },
                    { value: 'shipped', label: 'Shipped' },
                    { value: 'delivered', label: 'Delivered' },
                    { value: 'rejected', label: 'Rejected' },
                    { value: 'failed', label: 'Failed' },
                    { value: 'cancelled', label: 'Cancelled' },
                  ];
              return (
                <>
                  {sellerShippedLock && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl px-3 py-2">
                      This order is in transit (shipped). As a seller, you can only mark it as Failed with a reason.
                    </p>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Order Status
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    {isSeller && !sellerShippedLock && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Sellers can set: Confirmed/Approved, Packed, Shipped, Rejected, or Failed.
                      </p>
                    )}
                  </div>

                  {!isSeller && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Payment Status
                      </label>
                      <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                        className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="failed">Failed</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Status Note (Sent to Customer) {reasonRequired ? <span className="text-rose-500">*</span> : null}
                    </label>
                    <textarea
                      rows={2}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder={reasonRequired ? 'Reason is required...' : 'e.g., Dispatched via courier...'}
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    {reasonRequired && !statusNote.trim() && (
                      <p className="mt-1 text-[11px] text-rose-500">Reason is required and will be sent to the customer.</p>
                    )}
                  </div>
                </>
              );
            })()}
            {!isSeller && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Assign Delivery Partner
                </label>
                <select
                  value={selectedDeliveryPartnerId}
                  onChange={(e) => setSelectedDeliveryPartnerId(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Unassigned</option>
                  {deliveryPartners.map((partner) => (
                    <option key={partner._id} value={partner._id}>
                      {partner.name || partner.email || partner.mobile}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-400">
                  The assigned partner earns the configured delivery commission once the order is delivered.
                </p>
              </div>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdateStatus()}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Updating...' : 'Save Status Update'}</span>
            </button>
          </div>
          )}

          {/* Payout Release (Admin) */}
          {canManagePayoutRelease && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-violet-500" />
                  Payout Release
                </h3>
                {order.payoutReleasedEarlyAt && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Released Early
                  </span>
                )}
              </div>

              {order.orderStatus !== 'delivered' ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Payout can be released early only after the order is delivered.
                </p>
              ) : order.payoutReleasedEarlyAt ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                    Payout was released early. Seller/franchise/delivery partner payouts are eligible in the To Pay queue.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Released on {new Date(order.payoutReleasedEarlyAt).toLocaleString('en-IN')}. Customer returns are disabled for this order.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Release payout now without waiting for the return window + cooling-off period. This moves eligible partner payouts to <span className="font-semibold">Processing</span> in To Pay.
                  </p>
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3">
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>Once released early, the customer will <strong>no longer be able to return</strong> this order.</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReleaseConfirmOpen(true)}
                    className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Release Payout Now</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Delivery Address */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex items-center space-x-2 font-extrabold text-slate-900 dark:text-white pb-1">
              <MapPin className="w-4 h-4 text-sky-500" />
              <span>Delivery Address</span>
            </div>
            <p className="font-bold text-slate-800 dark:text-slate-200">{order.deliveryAddress?.fullName}</p>
            <p className="text-slate-600 dark:text-slate-300">{order.deliveryAddress?.phone}</p>
            <p className="text-slate-600 dark:text-slate-300">
              {[order.deliveryAddress?.addressLine1, order.deliveryAddress?.addressLine2, order.deliveryAddress?.landmark]
                .filter(Boolean)
                .join(', ')}
            </p>
            <p className="font-semibold text-slate-500 dark:text-slate-400">
              {[order.deliveryAddress?.city, order.deliveryAddress?.district, order.deliveryAddress?.state]
                .filter(Boolean)
                .join(', ')}{' '}
              — {order.deliveryAddress?.pincode}
            </p>
          </div>

          {/* Seller & Payment Info */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center space-x-2 font-extrabold text-slate-900 dark:text-white">
              <Store className="w-4 h-4 text-indigo-500" />
              <span>Seller & Franchise</span>
            </div>
            <p className="font-bold text-slate-800 dark:text-slate-200">{order.sellerName}</p>
            <p className="text-slate-500 dark:text-slate-400">
              {[order.sellerDistrict, order.sellerState].filter(Boolean).join(', ')}
            </p>
            {order.franchiseName && (
              <p className="text-sky-600 dark:text-sky-400 font-semibold">
                Franchise Zone: {order.franchiseName}
              </p>
            )}
            <p className="text-amber-600 dark:text-amber-400 font-semibold inline-flex items-center gap-1">
              <Bike className="w-3.5 h-3.5" />
              Delivery Partner: {order.deliveryPartnerName || 'Unassigned'}
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center space-x-2">
              <PaymentGatewayLogo gatewayId={order.paymentMethod} name={order.paymentMethod} size="sm" />
              <span className="uppercase font-bold">
                {order.paymentMethod} • {order.paymentStatus}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Release Payout Early confirmation modal */}
      {releaseConfirmOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Release payout early?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    This will immediately move partner payouts for order{' '}
                    <strong className="font-mono">{order?.orderNumber}</strong> to{' '}
                    <strong>Processing</strong> (To Pay), without waiting for the return window + cooling-off period.
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                    The customer will no longer be able to return this order.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReleaseConfirmOpen(false)}
                  disabled={releasingPayout}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReleasePayoutEarly}
                  disabled={releasingPayout}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{releasingPayout ? 'Releasing...' : 'Release Payout Now'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
