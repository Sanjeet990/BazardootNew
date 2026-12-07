import { useState } from 'react';
import { ShieldAlert, Headphones, Mail, Phone, Home, LogOut, Loader2 } from 'lucide-react';

export default function BannedScreen({ message, onBackToHome, onLogout }) {
  const [signingOut, setSigningOut] = useState(false);

  const displayMessage =
    message || "You're banned. Contact the customer support to get unbanned.";

  const handleLogoutClick = async () => {
    if (!onLogout || signingOut) return;
    setSigningOut(true);
    try {
      await onLogout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Warning Icon Badge */}
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-md shadow-rose-500/10">
          <ShieldAlert className="w-8 h-8" />
        </div>

        {/* Header Text */}
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Account Suspended
          </h2>
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            {displayMessage}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
            Your account privileges have been restricted by the platform administration. Please contact our support team to request a review of your account status.
          </p>
        </div>

        {/* Support Quick Contacts */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 text-xs space-y-2.5 text-left">
          <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300 font-bold">
            <Headphones className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Customer Support Escalations</span>
          </div>
          <div className="space-y-1 text-slate-600 dark:text-slate-400 pl-6">
            <p className="flex items-center space-x-2">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a href="mailto:support@bazardoot.com" className="text-sky-600 dark:text-sky-400 hover:underline">
                support@bazardoot.com
              </a>
            </p>
            <p className="flex items-center space-x-2">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a href="tel:+917903003794" className="hover:underline">
                +91 79030 03794
              </a>
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          {onLogout && (
            <button
              onClick={handleLogoutClick}
              disabled={signingOut}
              type="button"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          )}
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              disabled={signingOut}
              type="button"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white transition-colors shadow-md shadow-rose-600/20 disabled:opacity-60"
            >
              <Home className="w-4 h-4" />
              <span>Back to Storefront</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
