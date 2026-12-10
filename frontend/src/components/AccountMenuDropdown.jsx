import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  CircleHelp,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Package,
  Sun,
  Ticket,
  User,
  Wallet,
} from 'lucide-react';
import { useTheme } from '../atoms/themeAtom';
import apiClient from '../utils/apiClient';

export default function AccountMenuDropdown({
  user,
  isManagementActive,
  onNavigate,
  onLogout,
  compact = false,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!user?._id) {
      setWalletEnabled(false);
      setWalletBalance(0);
      return;
    }
    let mounted = true;
    apiClient
      .get('/api/wallet/me', { params: { limit: 1 } })
      .then((res) => {
        if (!mounted) return;
        setWalletEnabled(Boolean(res.data?.data?.walletEnabled));
        setWalletBalance(Number(res.data?.data?.walletBalance || 0));
      })
      .catch(() => {
        if (mounted) {
          setWalletEnabled(false);
          setWalletBalance(0);
        }
      });
    return () => {
      mounted = false;
    };
  }, [user?._id, isOpen]);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const go = (tab) => {
    setIsOpen(false);
    onNavigate?.(tab);
  };

  if (!user) {
    return (
      <button
        onClick={() => onNavigate?.('login')}
        type="button"
        className={
          compact
            ? `px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-semibold native-tap ${className}`
            : `inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors shadow-sm shadow-sky-600/30 ${className}`
        }
      >
        {compact ? 'Sign In' : (
          <>
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </>
        )}
      </button>
    );
  }

  const initial = user.name?.charAt(0).toUpperCase() || 'U';

  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      <button
        onClick={() => setIsOpen((v) => !v)}
        type="button"
        aria-label="Account menu"
        aria-expanded={isOpen}
        className={
          compact
            ? 'w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center text-xs font-bold shrink-0 native-tap shadow-sm'
            : 'flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-900 text-sky-800 dark:text-sky-300 text-sm font-semibold transition-colors'
        }
      >
        {compact ? (
          initial
        ) : (
          <>
            <div className="w-6 h-6 rounded-lg bg-sky-600 text-white flex items-center justify-center text-xs font-bold">
              {initial}
            </div>
            <span className="truncate max-w-[100px]">{user.name}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-sky-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          </>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-100 text-left">
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email || user.mobile || ''}</p>
          </div>

          <div className="py-1 space-y-0.5">
            <button
              type="button"
              onClick={() => go('profile')}
              className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <User className="w-4 h-4 text-slate-500" />
              <span>My Profile</span>
            </button>

            <button
              type="button"
              onClick={() => go('orders')}
              className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Package className="w-4 h-4 text-sky-500" />
              <span>My Orders</span>
            </button>

            {walletEnabled && (
              <button
                type="button"
                onClick={() => go('my-wallet')}
                className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Wallet className="w-4 h-4 text-amber-500" />
                <span>My Wallet</span>
                <span className="ml-auto px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 text-[11px] font-extrabold tabular-nums">
                  ₹{walletBalance.toFixed(2)}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => go('my-addresses')}
              className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <MapPin className="w-4 h-4 text-emerald-500" />
              <span>My Addresses</span>
            </button>

            <button
              type="button"
              onClick={() => go('my-tickets')}
              className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Ticket className="w-4 h-4 text-amber-500" />
              <span>My Tickets</span>
            </button>

            <button
              type="button"
              onClick={() => go('my-faqs')}
              className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <CircleHelp className="w-4 h-4 text-violet-500" />
              <span>FAQs</span>
            </button>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
            <p className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              Appearance
            </p>
            <div className="px-2 pb-1">
              <div
                className="inline-flex w-full items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80"
                role="group"
                aria-label="Color theme switcher"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-label="Light mode"
                  className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    theme === 'light'
                      ? 'bg-white text-amber-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-label="Dark mode"
                  className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    theme === 'dark'
                      ? 'bg-slate-900 text-sky-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>
          </div>

          {onLogout && (
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center space-x-2.5 p-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
