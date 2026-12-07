import { AlertTriangle, UserX, UserCheck, X } from 'lucide-react';

/**
 * Accessible Themed Ban / Unban Confirmation Modal
 * Mirrors ConfirmDeleteModal styling with light & dark mode support.
 */
export default function ConfirmBanModal({
  isOpen,
  user = null,
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!isOpen || !user) return null;

  const isBanning = Boolean(user.isActive);
  const identifier = user.email || user.mobile || user._id || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150">
        {/* Header with Icon */}
        <div className="flex items-start justify-between">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${
              isBanning
                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {isBanning ? (
              <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <UserCheck className="w-6 h-6 stroke-[2.2]" />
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

        {/* Title and Message */}
        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {isBanning ? 'Ban User Account' : 'Unban User Account'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isBanning
              ? 'Are you sure you want to ban this account? The user will immediately lose platform access until unbanned.'
              : 'Are you sure you want to unban this account? Platform access will be restored immediately.'}
          </p>
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 break-all">
            {user.name} {identifier ? `(${identifier})` : ''}
          </div>
        </div>

        {/* Modal Buttons */}
        <div className="flex items-center justify-end space-x-3 pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            type="button"
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            type="button"
            className={`inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md active:scale-[0.98] disabled:opacity-50 ${
              isBanning
                ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
            }`}
          >
            {isBanning ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
            <span>
              {loading
                ? isBanning
                  ? 'Banning...'
                  : 'Unbanning...'
                : isBanning
                ? 'Ban Account'
                : 'Unban Account'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
