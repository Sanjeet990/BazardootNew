import { useState, useEffect, useCallback } from 'react';
import { CreditCard, Save, RefreshCw, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';

export default function PaymentGatewaysPage() {
  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Payment Gateways',
      description: 'Configure pluggable payment gateways for Bazardoot checkout.',
      keywords: 'bazardoot, payment gateways, cod, cashfree',
    });
  }, []);

  const [gateways, setGateways] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');

  const fetchGateways = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/payment-gateways');
      setGateways(res.data?.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment gateways.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGateways();
  }, [fetchGateways]);

  const updateLocalGateway = (id, patch) => {
    setGateways((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const updateLocalField = (id, key, value) => {
    setGateways((prev) =>
      prev.map((g) =>
        g.id === id ? { ...g, config: { ...(g.config || {}), [key]: value } } : g
      )
    );
  };

  const handleSave = async (gw) => {
    setSavingId(gw.id);
    try {
      const res = await apiClient.put(`/api/payment-gateways/${gw.id}`, {
        isEnabled: gw.isEnabled,
        config: gw.config || {},
      });
      toast.success(res.data?.message || `${gw.name} configuration saved.`);
      fetchGateways();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save gateway configuration.');
    } finally {
      setSavingId('');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading payment gateways...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 max-w-5xl w-full">
      <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/50 flex items-center space-x-3 text-xs text-sky-800 dark:text-sky-300">
        <ShieldCheck className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          Payment gateways are loaded dynamically from <code className="font-mono font-bold">backend/paymentgateways/*.json</code>. Enable a gateway and fill in its required credentials to make it available at checkout.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {gateways.map((gw) => (
          <div
            key={gw.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center space-x-3">
                  <PaymentGatewayLogo gatewayId={gw.id} logoUrl={gw.logoUrl} name={gw.name} size="lg" />
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{gw.name}</h3>
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          gw.isEnabled
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {gw.isEnabled ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        <span>{gw.isEnabled ? 'Enabled' : 'Disabled'}</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{gw.description}</p>
                  </div>
                </div>

                <label className="inline-flex items-center space-x-2 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={Boolean(gw.isEnabled)}
                    onChange={(e) => updateLocalGateway(gw.id, { isEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-sky-600"
                  />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Active</span>
                </label>
              </div>

              {/* Dynamic Fields from gateway JSON */}
              {gw.id === 'wallet' && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                  <strong>Global Wallet Setting:</strong> Controls whether Bazardoot Wallet is enabled by default for all users. Per-user wallet overrides set in <strong>User Management</strong> take precedence over this global setting.
                </div>
              )}
              <div className="space-y-3">
                {(gw.fields || []).map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    {field.type === 'select' ? (
                      <select
                        value={gw.config?.[field.key] ?? field.default ?? ''}
                        onChange={(e) => updateLocalField(gw.id, field.key, e.target.value)}
                        className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type || 'text'}
                        value={gw.config?.[field.key] ?? field.default ?? ''}
                        onChange={(e) => updateLocalField(gw.id, field.key, e.target.value)}
                        placeholder={field.placeholder || ''}
                        className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={savingId === gw.id}
                onClick={() => handleSave(gw)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingId === gw.id ? 'Saving...' : 'Save Configuration'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
