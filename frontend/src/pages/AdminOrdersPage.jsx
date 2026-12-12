import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Zap,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../atoms/authAtom';
import apiClient from '../utils/apiClient';
import RowActionsMenu from '../components/RowActionsMenu';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';
import { setPageMeta } from '../utils/seo';

export default function AdminOrdersPage({ onOpenOrder }) {
  const { user, activeRole } = useAuth();
  const role = activeRole || (user?.roles?.includes('super_admin') ? 'super_admin' : user?.roles?.[0]) || '';
  const isSeller = role === 'seller';
  // Support agents can browse orders read-only.
  const isReadOnly = role === 'customer_support_agent';
  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Orders Management',
      description: 'View, approve, reject, and manage customer orders on Bazardoot.',
      keywords: 'bazardoot, orders, management, fulfillment',
    });
  }, []);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [quickFilter, setQuickFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  // Confirm Approve / Reject Modal
  const [actionTarget, setActionTarget] = useState(null); // { order, nextStatus }
  const [actionNote, setActionNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/orders', {
        params: {
          page,
          limit: 15,
          search,
          orderStatus: orderStatus === 'all' ? '' : orderStatus,
          paymentStatus: paymentStatus === 'all' ? '' : paymentStatus,
          isQuickOrder: quickFilter === 'all' ? '' : quickFilter,
        },
      });
      setOrders(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, search, orderStatus, paymentStatus, quickFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleConfirmStatusAction = async () => {
    if (!actionTarget) return;
    if (actionTarget.nextStatus !== 'confirmed' && !actionNote.trim()) {
      toast.error('Please enter a reason.');
      return;
    }
    setUpdating(true);
    try {
      const res = await apiClient.patch(`/api/orders/${actionTarget.order._id}/status`, {
        orderStatus: actionTarget.nextStatus,
        note: actionNote.trim(),
      });
      toast.success(res.data?.message || `Order ${actionTarget.nextStatus}.`);
      setActionTarget(null);
      setActionNote('');
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order status.');
    } finally {
      setUpdating(false);
    }
  };

  const statusBadge = (status) => {
    const map = {
      payment_pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
      placed: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      confirmed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      packed: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
      shipped: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400',
      failed: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400',
      cancelled: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
    };
    return map[status] || map.placed;
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search order #, seller, customer, pincode..."
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={orderStatus}
            onChange={(e) => {
              setOrderStatus(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Order Statuses</option>
            <option value="payment_pending">Payment Pending</option>
            <option value="placed">Placed</option>
            <option value="confirmed">Approved / Confirmed</option>
            <option value="packed">Packed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="rejected">Rejected</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Payments</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
          </select>

          <select
            value={quickFilter}
            onChange={(e) => {
              setQuickFilter(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Delivery Types</option>
            <option value="true">Quick Orders</option>
            <option value="false">Standard Orders</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4 hidden md:table-cell">Customer</th>
                <th className="py-3 px-4 hidden lg:table-cell">Seller</th>
                <th className="py-3 px-4 hidden sm:table-cell">Total & Payment</th>
                <th className="py-3 px-4 hidden md:table-cell">Status</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => {
                  const rowActions = [
                    {
                      label: 'View',
                      icon: Eye,
                      onClick: () => onOpenOrder?.(ord._id),
                    },
                  ];

                  if (!isReadOnly && ord.orderStatus === 'placed') {
                    rowActions.push({
                      label: 'Approve',
                      icon: CheckCircle2,
                      iconClass: 'text-emerald-500',
                      onClick: () => {
                        setActionNote('Order approved');
                        setActionTarget({ order: ord, nextStatus: 'confirmed' });
                      },
                    });
                  }

                  if (!isReadOnly && !['rejected', 'delivered', 'cancelled', 'failed'].includes(ord.orderStatus)) {
                    const sellerShippedLock = isSeller && ord.orderStatus === 'shipped';
                    if (!sellerShippedLock) {
                      rowActions.push({
                        label: 'Reject',
                        icon: XCircle,
                        danger: true,
                        onClick: () => {
                          setActionNote('');
                          setActionTarget({ order: ord, nextStatus: 'rejected' });
                        },
                      });
                    }
                  }

                  return (
                    <tr
                      key={ord._id}
                      onClick={() => onOpenOrder?.(ord._id)}
                      className={`cursor-pointer transition-colors ${
                        ord.orderStatus === 'failed' || ord.paymentStatus === 'failed'
                          ? 'bg-rose-50/90 dark:bg-rose-950/35 hover:bg-rose-100/80 dark:hover:bg-rose-950/50'
                          : 'even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold font-mono text-slate-900 dark:text-white">
                            {ord.orderNumber}
                          </span>
                          {ord.isQuickOrder && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-bold">
                              <Zap className="w-2.5 h-2.5 mr-0.5" />
                              Quick
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ord.items?.length || 0} item(s) • {new Date(ord.createdAt).toLocaleDateString()}
                        </p>
                        <div className="flex items-center gap-2 mt-1 md:hidden">
                          <span className="font-bold text-slate-800 dark:text-slate-200">₹{ord.grandTotal}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${statusBadge(ord.orderStatus)}`}>
                            {ord.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {ord.deliveryAddress?.fullName || ord.userId?.name || 'Customer'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {ord.deliveryAddress?.city}, {ord.deliveryAddress?.pincode}
                        </p>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{ord.sellerName}</p>
                        <p className="text-[11px] text-slate-400">
                          {[ord.sellerDistrict, ord.sellerState].filter(Boolean).join(', ')}
                        </p>
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell">
                        <p className="font-extrabold text-slate-900 dark:text-white">₹{ord.grandTotal}</p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 uppercase mt-0.5">
                          <PaymentGatewayLogo gatewayId={ord.paymentMethod} name={ord.paymentMethod} size="xs" />
                          <span>
                            {ord.paymentMethod} • {ord.paymentStatus}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${statusBadge(ord.orderStatus)}`}>
                          {ord.orderStatus.replace(/_/g, ' ')}
                        </span>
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
            Showing <strong className="text-slate-800 dark:text-slate-200">{orders.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> orders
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

      {/* Approve / Reject Confirmation Modal */}
      {actionTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {actionTarget.nextStatus === 'confirmed' ? 'Approve Order' : 'Reject Order'} ({actionTarget.order.orderNumber})
                </h3>
                <button
                  type="button"
                  onClick={() => setActionTarget(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {actionTarget.nextStatus === 'confirmed'
                  ? 'Confirming this order will notify the customer and move it to Confirmed status.'
                  : 'Rejecting this order will restore product stock and notify the customer. A reason is required.'}
              </p>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Note to Customer {actionTarget.nextStatus === 'confirmed' ? '(Optional)' : <span className="text-rose-500">* (Required)</span>}
                </label>
                <textarea
                  rows={2}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={actionTarget.nextStatus === 'confirmed' ? 'Enter note (optional)...' : 'Enter rejection reason (required)...'}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
                {actionTarget.nextStatus !== 'confirmed' && !actionNote.trim() && (
                  <p className="mt-1 text-[11px] text-rose-500">Reason is required.</p>
                )}
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActionTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={updating || (actionTarget.nextStatus !== 'confirmed' && !actionNote.trim())}
                  onClick={handleConfirmStatusAction}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
                    actionTarget.nextStatus === 'confirmed'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {updating
                    ? 'Updating...'
                    : actionTarget.nextStatus === 'confirmed'
                    ? 'Approve Order'
                    : 'Reject Order'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
