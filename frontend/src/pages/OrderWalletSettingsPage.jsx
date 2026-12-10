import { useState, useEffect, useCallback } from 'react';
import { Wallet, Banknote, Save, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

export default function OrderWalletSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [walletEnabled, setWalletEnabled] = useState(true);
  const [savingWallet, setSavingWallet] = useState(false);
  const [orderRules, setOrderRules] = useState({
    minOrderAmount: 0,
    codMinOrderAmount: 0,
    codMaxOrderAmount: 0,
  });
  const [savingOrderRules, setSavingOrderRules] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Wallet & Order Rules',
      description: 'Configure global wallet availability, minimum order amount, and COD amount thresholds.',
      keywords: 'bazardoot, wallet settings, cod limits, minimum order amount',
    });
  }, []);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/site-settings');
      const d = res.data?.data || {};
      if (typeof d.walletEnabled === 'boolean') {
        setWalletEnabled(d.walletEnabled);
      }
      setOrderRules({
        minOrderAmount: Number(d.minOrderAmount || 0),
        codMinOrderAmount: Number(d.codConfig?.minOrderAmount || 0),
        codMaxOrderAmount: Number(d.codConfig?.maxOrderAmount || 0),
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleToggleWallet = async () => {
    const next = !walletEnabled;
    setSavingWallet(true);
    try {
      await apiClient.put('/api/wallet/settings', { walletEnabled: next });
      setWalletEnabled(next);
      toast.success(`Wallet ${next ? 'enabled' : 'disabled'} globally.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update global wallet setting.');
    } finally {
      setSavingWallet(false);
    }
  };

  const handleSaveOrderRules = async (e) => {
    e.preventDefault();
    setSavingOrderRules(true);
    try {
      const res = await apiClient.put('/api/site-settings/order-rules', {
        minOrderAmount: Number(orderRules.minOrderAmount || 0),
        codMinOrderAmount: Number(orderRules.codMinOrderAmount || 0),
        codMaxOrderAmount: Number(orderRules.codMaxOrderAmount || 0),
      });
      const d = res.data?.data || {};
      setOrderRules({
        minOrderAmount: Number(d.minOrderAmount || 0),
        codMinOrderAmount: Number(d.codConfig?.minOrderAmount || 0),
        codMaxOrderAmount: Number(d.codConfig?.maxOrderAmount || 0),
      });
      toast.success(res.data?.message || 'Order & COD rules updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order rules.');
    } finally {
      setSavingOrderRules(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Wallet & Order Rules
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure global wallet access, minimum order amount, and COD eligibility limits
          </p>
        </div>
        <button
          type="button"
          onClick={fetchSettings}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
          title="Refresh Settings"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Global Wallet Settings */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Global Bazardoot Wallet
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Enable or disable wallet globally for all users. Per-user wallet overrides configured in User Management take precedence over this setting.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={savingWallet}
          onClick={handleToggleWallet}
          className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
            walletEnabled
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          {savingWallet ? 'Updating...' : walletEnabled ? 'Enabled (Click to Disable)' : 'Disabled (Click to Enable)'}
        </button>
      </div>

      {/* Order & COD Threshold Rules */}
      <form
        onSubmit={handleSaveOrderRules}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex items-start space-x-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Order & COD Amount Rules
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Configure global minimum order amount and restrict Cash on Delivery (COD) to orders within a min/max range (0 = no limit).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Min Order Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={orderRules.minOrderAmount}
              onChange={(e) =>
                setOrderRules((prev) => ({ ...prev, minOrderAmount: e.target.value }))
              }
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              COD Min Order Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={orderRules.codMinOrderAmount}
              onChange={(e) =>
                setOrderRules((prev) => ({ ...prev, codMinOrderAmount: e.target.value }))
              }
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              COD Max Order Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={orderRules.codMaxOrderAmount}
              onChange={(e) =>
                setOrderRules((prev) => ({ ...prev, codMaxOrderAmount: e.target.value }))
              }
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingOrderRules}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingOrderRules ? 'Saving...' : 'Save Order & COD Rules'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
