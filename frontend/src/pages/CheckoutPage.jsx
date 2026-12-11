import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  MapPin,
  Truck,
  Tag,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Zap,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useCart } from '../atoms/cartAtom';
import { useAuth } from '../atoms/authAtom';
import UserAddressModal from '../components/UserAddressModal';
import { setPageMeta } from '../utils/seo';
import { launchCashfreeCheckout } from '../utils/cashfreeSdk';
import PaymentGatewayLogo from '../components/PaymentGatewayLogo';

export default function CheckoutPage({ groupKey, onBackToCart, onOrderSuccess }) {
  const { groups, clearGroup } = useCart();
  const { user } = useAuth();

  const group = groups.find((g) => g.groupKey === groupKey) || groups[0] || null;

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Checkout',
      description: 'Complete your order on Bazardoot.',
      keywords: 'bazardoot, checkout, shipping, payment',
    });
  }, []);

  const initialAddresses = Array.isArray(user?.addresses) ? user.addresses : [];
  const [savedAddresses, setSavedAddresses] = useState(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState(() => {
    const def = initialAddresses.find((a) => a.isDefault) || initialAddresses[0];
    return def?._id ? String(def._id) : '';
  });
  const [addAddressOpen, setAddAddressOpen] = useState(false);

  const loadSavedAddresses = async (selectNewest = false) => {
    try {
      const res = await apiClient.get('/api/users/me/addresses');
      const raw = res.data?.data;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.addresses) ? raw.addresses : [];
      setSavedAddresses(list);
      if (list.length > 0) {
        if (selectNewest) {
          setSelectedAddressId(String(list[list.length - 1]._id));
        } else {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId((prev) =>
            prev && list.some((a) => String(a._id) === String(prev)) ? prev : String(def._id)
          );
        }
      }
    } catch {
      // Keep initial user.addresses if fetch fails
    }
  };

  useEffect(() => {
    if (user) {
      loadSavedAddresses(false);
    }
  }, [user?._id]);

  const selectedAddrObj =
    savedAddresses.find((a) => String(a._id) === String(selectedAddressId)) ||
    savedAddresses.find((a) => a.isDefault) ||
    savedAddresses[0] ||
    null;

  const address = selectedAddrObj
    ? {
        label: selectedAddrObj.label || 'Home',
        fullName: selectedAddrObj.recipientName || selectedAddrObj.fullName || user?.name || '',
        phone: selectedAddrObj.mobile || selectedAddrObj.phone || user?.mobile || '',
        addressLine1: selectedAddrObj.addressLine1 || '',
        addressLine2: selectedAddrObj.addressLine2 || '',
        landmark: selectedAddrObj.landmark || '',
        city: selectedAddrObj.city || '',
        district: selectedAddrObj.district || '',
        state: selectedAddrObj.state || '',
        pincode: selectedAddrObj.pincode || '',
        latitude: selectedAddrObj.latitude ?? null,
        longitude: selectedAddrObj.longitude ?? null,
      }
    : {
        label: '',
        fullName: '',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        landmark: '',
        city: '',
        district: '',
        state: '',
        pincode: '',
        latitude: null,
        longitude: null,
      };

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [selectedShippingModeId, setSelectedShippingModeId] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [paymentGateways, setPaymentGateways] = useState([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  useEffect(() => {
    apiClient
      .get('/api/payment-gateways/active')
      .then((res) => {
        const list = res.data?.data || [];
        setPaymentGateways(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (paymentGateways.length === 0) return;
    const grandTotal = Number(preview?.summary?.grandTotal ?? 0);
    const isSelectable = (gw) => {
      if (gw.id === 'wallet' && Number(gw.walletBalance ?? 0) < grandTotal) return false;
      if (gw.id === 'cod') {
        const minCod = Number(gw.limits?.minOrderAmount || 0);
        const maxCod = Number(gw.limits?.maxOrderAmount || 0);
        if (minCod > 0 && grandTotal < minCod) return false;
        if (maxCod > 0 && grandTotal > maxCod) return false;
      }
      return true;
    };
    const current = paymentGateways.find((g) => g.id === selectedPaymentMethod);
    if (!current || !isSelectable(current)) {
      const firstValid = paymentGateways.find(isSelectable);
      setSelectedPaymentMethod(firstValid ? firstValid.id : '');
    }
  }, [paymentGateways, preview?.summary?.grandTotal, selectedPaymentMethod]);

  const sellerId = group?.sellerId || '';
  const isQuickOrder = Boolean(group?.isQuickProduct);
  const itemsPayloadJson = JSON.stringify(
    (group?.items || []).map((it) => ({
      productId: it.productId,
      variantId: it.variantId || null,
      quantity: it.quantity,
    }))
  );

  useEffect(() => {
    if (!sellerId) return;
    let active = true;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await apiClient.post('/api/orders/checkout-preview', {
          sellerId,
          isQuickOrder,
          items: JSON.parse(itemsPayloadJson),
          deliveryAddress: {
            city: address.city,
            district: address.district,
            state: address.state,
            pincode: address.pincode,
            latitude: address.latitude,
            longitude: address.longitude,
          },
          couponCode: appliedCoupon,
          shippingModeId: selectedShippingModeId,
        });
        if (!active) return;
        const data = res.data?.data;
        setPreview(data);
        if (appliedCoupon && data?.coupon?.couponError) {
          toast.warning(data.coupon.couponError);
          setAppliedCoupon('');
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to calculate checkout summary.');
        }
      } finally {
        if (active) setPreviewLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    sellerId,
    isQuickOrder,
    itemsPayloadJson,
    address.city,
    address.district,
    address.state,
    address.pincode,
    address.latitude,
    address.longitude,
    appliedCoupon,
    selectedShippingModeId,
  ]);

  if (!group) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">No items selected for checkout</h2>
        <button
          type="button"
          onClick={onBackToCart}
          className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold"
        >
          Back to Cart
        </button>
      </div>
    );
  }

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    setAppliedCoupon(clean);
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddrObj || !address.addressLine1?.trim() || !/^\d{6}$/.test(String(address.pincode || '').trim())) {
      toast.warning('Please select or add a delivery address first.');
      setAddAddressOpen(true);
      return;
    }
    if (!preview?.selectedShippingMode) {
      toast.warning('No eligible shipping method is available for this address.');
      return;
    }
    if (!selectedPaymentMethod) {
      toast.warning('Please select a payment method.');
      return;
    }

    setPlacingOrder(true);
    try {
      const res = await apiClient.post('/api/orders', {
        sellerId: group.sellerId,
        isQuickOrder: group.isQuickProduct,
        items: group.items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || null,
          quantity: it.quantity,
        })),
        deliveryAddress: address,
        couponCode: appliedCoupon,
        shippingModeId: preview.selectedShippingMode._id,
        paymentMethod: selectedPaymentMethod,
      });

      const { order, payment } = res.data?.data || {};
      clearGroup(group.groupKey);

      if (selectedPaymentMethod === 'cashfree' && payment?.paymentSessionId) {
        try {
          await launchCashfreeCheckout({
            orderId: order._id,
            paymentSessionId: payment.paymentSessionId,
            mode: payment.mode,
          });
          return;
        } catch (sdkErr) {
          toast.error(sdkErr.message || 'Unable to launch Cashfree checkout.');
          onOrderSuccess?.(order);
          return;
        }
      }

      toast.success(`Order ${order?.orderNumber || ''} placed successfully!`);
      onOrderSuccess?.(order);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const inputCls =
    'w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500';
  const summary = preview?.summary || {};
  const shippingModes = preview?.shippingModes || [];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBackToCart}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Checkout — {group.sellerName}</span>
              {group.isQuickProduct && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                  <Zap className="w-3 h-3" />
                  <span>Quick</span>
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review delivery address, shipping mode, coupon, and payment method.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Address, Shipping, Coupon, Payment */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Delivery Address */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-sky-500" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">1. Delivery Address</h2>
              </div>
              <button
                type="button"
                onClick={() => setAddAddressOpen(true)}
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Address</span>
              </button>
            </div>

            {savedAddresses.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No saved delivery addresses found. Please add an address to continue.
                </p>
                <button
                  type="button"
                  onClick={() => setAddAddressOpen(true)}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Delivery Address</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedAddresses.map((sa, idx) => {
                  const isSelected = String(sa._id) === String(selectedAddrObj?._id);
                  return (
                    <label
                      key={sa._id || idx}
                      className={`flex items-start space-x-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-600 ring-1 ring-sky-600'
                          : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={isSelected}
                        onChange={() => setSelectedAddressId(String(sa._id))}
                        className="mt-1 text-sky-600"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {sa.recipientName || sa.fullName || user?.name}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                            {sa.label || 'Address'}
                          </span>
                          {sa.isDefault && (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                              Default
                            </span>
                          )}
                          {(sa.mobile || sa.phone) && (
                            <span className="text-slate-500 dark:text-slate-400">
                              • {sa.mobile || sa.phone}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">
                          {[sa.addressLine1, sa.addressLine2, sa.landmark].filter(Boolean).join(', ')}
                        </p>
                        <p className="font-semibold text-slate-500 dark:text-slate-400">
                          {[sa.city, sa.district, sa.state].filter(Boolean).join(', ')} — {sa.pincode}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Shipping Method */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Truck className="w-4 h-4 text-sky-500" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">2. Shipping Method</h2>
              </div>
              {previewLoading && (
                <span className="inline-flex items-center space-x-1 text-[11px] text-slate-400">
                  <RefreshCw className="w-3 h-3 animate-spin text-sky-500" />
                  <span>Updating...</span>
                </span>
              )}
            </div>

            {previewLoading && !preview ? (
              <div className="py-4 text-xs text-slate-400 flex items-center space-x-2">
                <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                <span>Calculating eligible shipping modes...</span>
              </div>
            ) : shippingModes.length === 0 ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No shipping mode is currently available for this address and product type.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {shippingModes.map((mode) => {
                  const active = String(preview?.selectedShippingMode?._id) === String(mode._id);
                  return (
                    <button
                      key={mode._id}
                      type="button"
                      onClick={() => setSelectedShippingModeId(mode._id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-600 ring-1 ring-sky-600'
                          : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{mode.shippingName}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">
                            {mode.scope}
                          </span>
                          {mode.isInstantShipping && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                              Instant
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Delivery: {mode.deliveryTime} • Dispatch: {mode.shippingTime}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {mode.customerShippingPayable === 0 ? 'FREE' : `₹${mode.customerShippingPayable}`}
                        </p>
                        {mode.sellerShippingContribution > 0 && mode.totalShippingCharge > 0 && (
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            Seller covers ₹{mode.sellerShippingContribution}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Apply Coupon */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Tag className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">3. Apply Coupon</h2>
            </div>

            <form onSubmit={handleApplyCoupon} className="flex space-x-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter coupon code"
                className={inputCls}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-bold shrink-0"
              >
                Apply
              </button>
              {appliedCoupon && (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon('');
                    setCouponInput('');
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold shrink-0"
                >
                  Remove
                </button>
              )}
            </form>

            {appliedCoupon && preview?.coupon?.couponDiscount > 0 && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Coupon {appliedCoupon} applied! You save ₹{preview.coupon.couponDiscount}.
                </span>
              </p>
            )}
          </div>

          {/* 4. Payment Method */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <CreditCard className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">4. Payment Method</h2>
            </div>

            <div className="space-y-2">
              {paymentGateways.map((gw) => {
                const isWalletGw = gw.id === 'wallet';
                const isCodGw = gw.id === 'cod';
                const walletBalance = Number(gw.walletBalance ?? 0);
                const grandTotal = Number(summary.grandTotal ?? 0);
                const isLowWalletBalance = isWalletGw && walletBalance < grandTotal;
                const codMin = Number(gw.limits?.minOrderAmount || 0);
                const codMax = Number(gw.limits?.maxOrderAmount || 0);
                const isCodOutOfRange =
                  isCodGw && ((codMin > 0 && grandTotal < codMin) || (codMax > 0 && grandTotal > codMax));
                const isDisabledGw = isLowWalletBalance || isCodOutOfRange;

                let codRangeReason = '';
                if (isCodOutOfRange) {
                  if (codMin > 0 && codMax > 0) {
                    codRangeReason = `COD is available for orders between ₹${codMin} and ₹${codMax}`;
                  } else if (codMin > 0) {
                    codRangeReason = `COD is available for orders of ₹${codMin} or more`;
                  } else if (codMax > 0) {
                    codRangeReason = `COD is available for orders up to ₹${codMax}`;
                  }
                }

                return (
                  <label
                    key={gw.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                      isDisabledGw
                        ? 'opacity-65 cursor-not-allowed bg-slate-100/80 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                        : selectedPaymentMethod === gw.id
                        ? 'cursor-pointer bg-sky-50 dark:bg-sky-950/30 border-sky-600 ring-1 ring-sky-600'
                        : 'cursor-pointer bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <input
                        type="radio"
                        name="paymentMethod"
                        disabled={isDisabledGw}
                        checked={selectedPaymentMethod === gw.id && !isDisabledGw}
                        onChange={() => {
                          if (!isDisabledGw) setSelectedPaymentMethod(gw.id);
                        }}
                        className="text-sky-600 shrink-0 disabled:opacity-50"
                      />
                      <PaymentGatewayLogo gatewayId={gw.id} logoUrl={gw.logoUrl} name={gw.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">{gw.name}</p>
                          {isWalletGw && (
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                isLowWalletBalance
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              }`}
                            >
                              Balance: ₹{walletBalance.toFixed(2)}
                            </span>
                          )}
                        </div>
                        {isLowWalletBalance ? (
                          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                            Balance low, add balance to continue
                          </p>
                        ) : isCodOutOfRange ? (
                          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                            {codRangeReason}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{gw.description}</p>
                        )}
                      </div>
                    </div>

                    {isLowWalletBalance && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          window.location.hash = '#my-wallet';
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-[11px] font-bold transition-colors"
                      >
                        Add Balance
                      </button>
                    )}
                  </label>
                );
              })}
              {paymentGateways.length === 0 && (
                <p className="text-xs text-rose-500">No payment gateways are currently enabled.</p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 lg:sticky lg:top-20 shadow-sm">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Order Summary
          </h3>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>Items Subtotal:</span>
              <span className="font-bold text-slate-900 dark:text-white">₹{summary.itemsSubtotal ?? 0}</span>
            </div>
            {summary.offerDiscountTotal > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Offer Savings:</span>
                <span className="font-bold">-₹{summary.offerDiscountTotal}</span>
              </div>
            )}
            {summary.couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Coupon ({appliedCoupon}):</span>
                <span className="font-bold">-₹{summary.couponDiscount}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {summary.customerShippingPayable === 0 ? 'FREE' : `₹${summary.customerShippingPayable ?? 0}`}
              </span>
            </div>
            {summary.taxType === 'intra_state' ? (
              <>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>CGST (same state):</span>
                  <span>₹{Number(summary.cgstTotal || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>SGST (same state):</span>
                  <span>₹{Number(summary.sgstTotal || 0).toFixed(2)}</span>
                </div>
              </>
            ) : summary.taxType === 'inter_state' ? (
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>IGST (inter-state):</span>
                <span>₹{Number(summary.igstTotal ?? summary.gstTotal ?? 0).toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>GST Included/Applied:</span>
                <span>₹{Number(summary.gstTotal ?? 0).toFixed(2)}</span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-baseline justify-between">
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">Order Total:</span>
            <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">
              ₹{summary.grandTotal ?? 0}
            </span>
          </div>

          {Number(preview?.minOrderAmount || 0) > 0 &&
            Number(summary.grandTotal ?? 0) < Number(preview.minOrderAmount) && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                Minimum order amount is ₹{preview.minOrderAmount}. Add ₹
                {(Number(preview.minOrderAmount) - Number(summary.grandTotal ?? 0)).toFixed(2)} more to place your order.
              </div>
            )}

          <button
            type="button"
            disabled={
              placingOrder ||
              !preview?.selectedShippingMode ||
              !selectedPaymentMethod ||
              (Number(preview?.minOrderAmount || 0) > 0 &&
                Number(summary.grandTotal ?? 0) < Number(preview.minOrderAmount))
            }
            onClick={handlePlaceOrder}
            className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-md transition-colors disabled:opacity-50"
          >
            {placingOrder ? 'Processing Order...' : 'Place Your Order'}
          </button>

          <div className="flex items-center space-x-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Safe and secure checkout powered by Bazardoot.</span>
          </div>
        </div>
      </div>

      {/* Add New Address Modal */}
      <UserAddressModal
        isOpen={addAddressOpen}
        user={user}
        hasExistingAddresses={savedAddresses.length > 0}
        apiBasePath="/api/users/me/addresses"
        selfService={true}
        onClose={() => setAddAddressOpen(false)}
        onSuccess={() => {
          setAddAddressOpen(false);
          loadSavedAddresses(true);
        }}
      />
    </div>
  );
}
