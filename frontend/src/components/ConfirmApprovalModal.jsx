import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle, X } from 'lucide-react';

export default function ConfirmApprovalModal({
  isOpen,
  productName = '',
  nextApproved = true,
  loading = false,
  onConfirm,
  onClose,
}) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) setNote('');
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${
              nextApproved
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
            }`}
          >
            {nextApproved ? (
              <CheckCircle2 className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <XCircle className="w-6 h-6 stroke-[2.2]" />
            )}
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {nextApproved ? 'Approve Product' : 'Reject Product'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {nextApproved
              ? 'Approving this product makes it eligible for live storefront listing under its seller.'
              : 'Rejecting this product will mark it as rejected (not pending). The seller will be notified with your reason and can appeal or edit & resubmit.'}
          </p>
          {productName && (
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 break-words">
              {productName}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {nextApproved ? 'Approval Note (Optional)' : 'Rejection Reason (Required)'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              nextApproved
                ? 'e.g., Verified pricing, GST, and images.'
                : 'e.g., Please update product images or HSN code. (required)'
            }
            className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          />
          {!nextApproved && !note.trim() && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              A reason is required so the seller can understand what to fix.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end space-x-3 pt-1">
          <button
            onClick={onClose}
            disabled={loading}
            type="button"
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(note.trim())}
            disabled={loading || (!nextApproved && !note.trim())}
            type="button"
            className={`inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md active:scale-[0.98] disabled:opacity-50 ${
              nextApproved
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
            }`}
          >
            {nextApproved ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
            <span>{loading ? 'Updating...' : nextApproved ? 'Approve Product' : 'Reject Product'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
