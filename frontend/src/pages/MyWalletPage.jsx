import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Wallet,
  PlusCircle,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';
import { loadCashfreeSdk } from '../utils/cashfreeSdk';

const QUICK_AMOUNTS = [100, 500, 1000, 2000];

export default function MyWalletPage({ verifyTxId = '', onBackToStore }) {
  const [loading, setLoading] = useState(true);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletEnabled, setWalletEnabled] = useState(true);
  const [topupGateways, setTopupGateways] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [amount, setAmount] = useState('500');
  const [selectedMethod, setSelectedMethod] = useState('');
  const [adding, setAdding] = useState(false);

  const lastVerifiedHashRef = useRef('');

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - My Wallet',
      description: 'Manage your Bazardoot Wallet balance, add funds, and view transaction history.',
      keywords: 'bazardoot, wallet, add money, transactions',
    });
  }, []);

  const fetchWallet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/wallet/me', { params: { page, limit: 15 } });
      const data = res.data?.data || {};
      setWalletBalance(Number(data.walletBalance || 0));
      setWalletEnabled(Boolean(data.walletEnabled));
      const gws = Array.isArray(data.topupGateways) ? data.topupGateways : [];
      setTopupGateways(gws);
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      if (res.data?.pagination) setPagination(res.data.pagination);
      if (gws.length > 0) {
        setSelectedMethod((prev) => (prev && gws.some((g) => g.id === prev) ? prev : gws[0].id));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load wallet.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (verifyTxId) {
      const hashKey = typeof window !== 'undefined' ? window.location.hash : verifyTxId;
      if (lastVerifiedHashRef.current === hashKey) return;
      lastVerifiedHashRef.current = hashKey;

      const paymentFailed =
        typeof window !== 'undefined' && window.location.hash.includes('payment_failed=1');
      const toastId = `verify-wallet-${verifyTxId}`;
      apiClient
        .post(`/api/wallet/topup/${verifyTxId}/verify`, { paymentFailed })
        .then((res) => {
          if (res.data?.verified) {
            toast.success('Amount added to your wallet!', { toastId });
          } else if (res.data?.paymentStatus === 'failed') {
            toast.error('Wallet top-up payment failed.', { toastId });
          } else {
            toast.info('Wallet top-up status updated.', { toastId });
          }
        })
        .catch(() => {})
        .finally(() => fetchWallet());
    } else {
      lastVerifiedHashRef.current = '';
      fetchWallet();
    }
  }, [verifyTxId, fetchWallet]);

  const handleAddMoney = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      toast.warning('Please enter a valid amount (minimum ₹1).');
      return;
    }
    if (!selectedMethod) {
      toast.error('No online payment method is available to add money.');
      return;
    }

    setAdding(true);
    try {
      const res = await apiClient.post('/api/wallet/topup', {
        amount: numericAmount,
        paymentMethod: selectedMethod,
      });
      const { transaction, payment } = res.data?.data || {};
      if (selectedMethod === 'cashfree' && payment?.paymentSessionId) {
        const Cashfree = await loadCashfreeSdk();
        const cfMode = payment.mode === 'sandbox' ? 'sandbox' : 'production';
        const cashfree = Cashfree({ mode: cfMode });
        const isLocalHttp = typeof window !== 'undefined' && window.location.protocol === 'http:';
        const useModal = isLocalHttp && cfMode !== 'sandbox';
        const result = await cashfree.checkout({
          paymentSessionId: payment.paymentSessionId,
          redirectTarget: useModal ? '_modal' : '_self',
        });
        if (useModal) {
          window.location.hash = `#wallet-payment/${transaction._id}${result?.error ? '?payment_failed=1' : ''}`;
        }
        return;
      }
      toast.info('Top-up initiated.');
      fetchWallet();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate wallet top-up.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          {onBackToStore && (
            <button
              type="button"
              onClick={onBackToStore}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-amber-500" />
              <span>My Wallet</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add money via online payment and pay faster at checkout
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchWallet}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
          title="Refresh Wallet"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Balance + Add Money Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Balance Card */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-white p-6 shadow-md flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Available Balance
              </p>
              <p className="text-3xl sm:text-4xl font-extrabold mt-1">
                ₹{walletBalance.toFixed(2)}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                walletEnabled ? 'bg-white/20 text-white' : 'bg-rose-900/60 text-rose-100'
              }`}
            >
              {walletEnabled ? 'Active' : 'Disabled'}
            </span>
          </div>

          <div className="pt-3 border-t border-white/20 text-xs text-white/90 space-y-1">
            <p className="font-semibold">Bazardoot Pay Wallet</p>
            <p className="text-[11px] text-white/80">
              Use your wallet balance for instant one-tap checkout on eligible orders.
            </p>
          </div>
        </div>

        {/* Add Amount to Wallet Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <PlusCircle className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Add Amount to Wallet
            </h2>
          </div>

          {!walletEnabled ? (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 flex items-start space-x-2.5 text-xs text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Wallet is currently disabled for your account. Please contact support or an administrator to enable wallet access.
              </p>
            </div>
          ) : (
            <form onSubmit={handleAddMoney} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Enter Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount to add"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm font-extrabold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {QUICK_AMOUNTS.map((qa) => (
                    <button
                      key={qa}
                      type="button"
                      onClick={() => setAmount(String(qa))}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        Number(amount) === qa
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      +₹{qa}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Pay Using (Online Methods Only)
                </label>
                {topupGateways.length === 0 ? (
                  <p className="text-xs text-rose-500">
                    No online payment gateway is currently enabled for adding wallet balance.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {topupGateways.map((gw) => (
                      <label
                        key={gw.id}
                        className={`flex items-center space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${
                          selectedMethod === gw.id
                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-500 ring-1 ring-amber-500'
                            : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="topupMethod"
                          checked={selectedMethod === gw.id}
                          onChange={() => setSelectedMethod(gw.id)}
                          className="text-amber-500 shrink-0"
                        />
                        <PaymentGatewayLogo gatewayId={gw.id} logoUrl={gw.logoUrl} name={gw.name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">{gw.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{gw.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={adding || topupGateways.length === 0}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-extrabold shadow-sm transition-all disabled:opacity-50"
              >
                {adding ? 'Processing...' : `Add ₹${Number(amount) || 0} to Wallet`}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Wallet Transactions
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {pagination.total} record(s)
          </span>
        </div>

        {loading && transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No wallet transactions yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((tx) => {
              const isCredit = tx.type === 'credit';
              return (
                <div
                  key={tx._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 even:bg-slate-50/70 dark:even:bg-slate-800/30 text-xs"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {tx.note || tx.purpose.replace(/_/g, ' ')}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{new Date(tx.createdAt).toLocaleString()}</span>
                        {tx.paymentMethod && (
                          <span className="uppercase font-semibold">• {tx.paymentMethod}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-extrabold ${
                        isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}₹{Number(tx.amount || 0).toFixed(2)}
                    </p>
                    <div className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase mt-0.5">
                      {tx.status === 'completed' ? (
                        <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                      ) : tx.status === 'failed' ? (
                        <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-0.5">
                          <XCircle className="w-3 h-3" /> Failed
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-0.5">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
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
    </div>
  );
}
