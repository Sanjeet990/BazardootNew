import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  MapPin,
  Store,
  Clock,
  RefreshCw,
  Save,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';

export default function AdminReturnDetailsPage({ returnId, onBack }) {
  const { activeRole } = useAuth();
  // Support agents can inspect returns read-only.
  const isReadOnly = activeRole === 'customer_support_agent';
  const [ret, setRet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nextStatus, setNextStatus] = useState('requested');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReturn = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/api/returns/${returnId}`);
      const r = res.data?.data;
      setRet(r);
      if (r) {
        setNextStatus(r.status || 'requested');
        setPageMeta({
          title: `Bazardoot - Return ${r.returnNumber}`,
          description: `Manage return request ${r.returnNumber}.`,
          keywords: 'bazardoot, return details',
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load return details.');
    } finally {
      setLoading(false);
    }
  }, [returnId]);

  useEffect(() => {
    loadReturn();
  }, [loadReturn]);

  const handleUpdateStatus = async () => {
    if (nextStatus === 'rejected' && !note.trim()) {
      toast.error('Please enter a rejection reason before rejecting this return request.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/returns/${returnId}/status`, {
        status: nextStatus,
        note: note.trim(),
      });
      toast.success(res.data?.message || 'Return status updated.');
      setNote('');
      loadReturn();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update return status.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading return details...</span>
      </div>
    );
  }

  if (!ret) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Return request not found.</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold">
          Back to Returns
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-5 max-w-5xl w-full mx-auto pb-8">
      <div className="flex items-center space-x-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-mono">
            Return {ret.returnNumber}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Order: <strong>{ret.orderNumber}</strong> • Type: <strong className="uppercase">{ret.returnType}</strong> • Status:{' '}
            <strong className="uppercase text-sky-600 dark:text-sky-400">{ret.status.replace('_', ' ')}</strong>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <RotateCcw className="w-4 h-4 text-sky-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Returned Items</h3>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(ret.items || []).map((it, idx) => (
                <div key={idx} className="py-3 flex justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {it.name} {it.variantName ? `— ${it.variantName}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Qty: {it.quantity} × ₹{it.unitPrice} • {it.returnWindowDays}-day return policy
                    </p>
                  </div>
                  <span className="font-extrabold text-slate-900 dark:text-white">₹{it.lineTotal}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
              <p>
                <strong>Reason:</strong> {ret.reason}
              </p>
              {ret.description && (
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Customer Note:</strong> {ret.description}
                </p>
              )}
              <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-2">
                <span>Total Refund Value</span>
                <span>₹{ret.refundAmount}</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Clock className="w-4 h-4 text-sky-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Return Timeline</h3>
            </div>
            {(ret.statusHistory || []).map((h, i) => (
              <div key={i} className="flex items-start space-x-3 text-xs">
                <div className="w-2.5 h-2.5 rounded-full bg-sky-500 mt-1.5 shrink-0" />
                <div className="flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="font-extrabold uppercase">{h.status.replace('_', ' ')}</span>
                    <span className="text-[11px] text-slate-400">{new Date(h.updatedAt).toLocaleString()}</span>
                  </div>
                  {h.note && <p className="text-slate-600 dark:text-slate-300">{h.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-5">
          {!isReadOnly && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
              Update Return Status
            </h3>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="requested">Requested</option>
              <option value="approved">Approved</option>
              <option value="picked_up">Picked Up</option>
              <option value="received">Received at Seller/Hub</option>
              <option value="refunded">Refunded</option>
              <option value="replaced">Replaced</option>
              <option value="rejected">Rejected</option>
            </select>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={nextStatus === 'rejected' ? 'Rejection reason (required, sent to customer)...' : 'Status note to customer...'}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            {nextStatus === 'rejected' && !note.trim() && (
              <p className="text-[11px] text-rose-500">Rejection reason is required and will be sent to the customer.</p>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleUpdateStatus}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Updating...' : 'Save Return Status'}</span>
            </button>
          </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex items-center space-x-2 font-extrabold text-slate-900 dark:text-white">
              <MapPin className="w-4 h-4 text-sky-500" />
              <span>Pickup Address</span>
            </div>
            <p className="font-bold">{ret.pickupAddress?.fullName}</p>
            <p className="text-slate-600 dark:text-slate-300">{ret.pickupAddress?.phone}</p>
            <p className="text-slate-600 dark:text-slate-300">{ret.pickupAddress?.addressLine1}</p>
            <p className="text-slate-500 dark:text-slate-400">
              {[ret.pickupAddress?.city, ret.pickupAddress?.district, ret.pickupAddress?.state].filter(Boolean).join(', ')} —{' '}
              {ret.pickupAddress?.pincode}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1 text-xs">
            <div className="flex items-center space-x-2 font-extrabold text-slate-900 dark:text-white pb-1">
              <Store className="w-4 h-4 text-indigo-500" />
              <span>Seller</span>
            </div>
            <p className="font-bold">{ret.sellerName}</p>
            <p className="text-slate-400">
              {[ret.sellerDistrict, ret.sellerState].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
