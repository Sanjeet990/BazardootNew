import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Truck,
  Zap,
  Gift,
  PlusCircle,
  Trash2,
  AlertCircle,
  RefreshCw,
  Save,
  Edit,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

const SCOPE_OPTIONS = ['Same Pin', 'Same District', 'Same State', 'All India'];

const createEmptyRule = () => ({
  minWeight: '',
  maxWeight: '',
  length: '',
  width: '',
  height: '',
  minPrice: '',
  maxPrice: '',
  shippingCharge: '',
  courierShippingCharge: '',
});

export default function ShippingModeFormPage({ modeId, initialMode = 'view', onBack }) {
  const isEdit = Boolean(modeId && modeId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialMode === 'edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [shippingName, setShippingName] = useState('');
  const [shippingTime, setShippingTime] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [isInstantShipping, setIsInstantShipping] = useState(false);
  const [isFreeShipping, setIsFreeShipping] = useState(false);
  const [scope, setScope] = useState('Same Pin');
  const [pricingRules, setPricingRules] = useState([createEmptyRule()]);
  const [instantShippingMode, setInstantShippingMode] = useState(null);

  useEffect(() => {
    setIsEditing(!isEdit || initialMode === 'edit');
  }, [isEdit, initialMode]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        if (isEdit) {
          const res = await apiClient.get(`/api/shipping-modes/${modeId}`);
          if (!active) return;
          const mode = res.data?.data;
          setInstantShippingMode(res.data?.instantShippingMode || null);
          if (mode) {
            setShippingName(mode.shippingName || '');
            setShippingTime(mode.shippingTime || '');
            setDeliveryTime(mode.deliveryTime || '');
            setIsInstantShipping(Boolean(mode.isInstantShipping));
            setIsFreeShipping(Boolean(mode.isFreeShipping));
            setScope(mode.scope || 'Same Pin');
            setPricingRules(
              Array.isArray(mode.pricingRules) && mode.pricingRules.length > 0
                ? mode.pricingRules.map((r) => ({ ...r }))
                : [createEmptyRule()]
            );
          }
        } else {
          const res = await apiClient.get('/api/shipping-modes', { params: { page: 1, limit: 1 } });
          if (!active) return;
          setInstantShippingMode(res.data?.instantShippingMode || null);
          setShippingName('');
          setShippingTime('');
          setDeliveryTime('');
          setIsInstantShipping(false);
          setIsFreeShipping(false);
          setScope('Same Pin');
          setPricingRules([createEmptyRule()]);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load shipping mode.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, modeId]);

  const anotherInstantActive =
    Boolean(instantShippingMode) && (!isEdit || instantShippingMode._id !== modeId);

  const handleRuleChange = (index, field, value) => {
    setPricingRules((prev) =>
      prev.map((rule, i) => (i === index ? { ...rule, [field]: value } : rule))
    );
  };

  const handleAddCondition = () => {
    setPricingRules((prev) => [...prev, createEmptyRule()]);
  };

  const handleRemoveCondition = (index) => {
    if (pricingRules.length <= 1) return;
    setPricingRules((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!shippingName.trim() || !shippingTime.trim() || !deliveryTime.trim()) {
      toast.warning('Please fill in Shipping Name, Shipping Time, and Delivery Time.');
      return;
    }

    const sanitizedRules = pricingRules.map((r) => ({
      minWeight: Number(r.minWeight) || 0,
      maxWeight: Number(r.maxWeight) || 0,
      length: Number(r.length) || 0,
      width: Number(r.width) || 0,
      height: Number(r.height) || 0,
      minPrice: Number(r.minPrice) || 0,
      maxPrice: Number(r.maxPrice) || 0,
      shippingCharge: Number(r.shippingCharge) || 0,
      courierShippingCharge: Number(r.courierShippingCharge) || 0,
    }));

    setSaving(true);
    try {
      const payload = {
        shippingName: shippingName.trim(),
        shippingTime: shippingTime.trim(),
        deliveryTime: deliveryTime.trim(),
        isInstantShipping,
        isFreeShipping,
        scope,
        pricingRules: sanitizedRules,
      };

      if (isEdit) {
        await apiClient.put(`/api/shipping-modes/${modeId}`, payload);
        toast.success('Shipping mode updated successfully.');
      } else {
        await apiClient.post('/api/shipping-modes', payload);
        toast.success('Shipping mode created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save shipping mode.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/shipping-modes/${modeId}`);
      toast.success(`"${shippingName}" deleted successfully.`);
      setDeleteModalOpen(false);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete shipping mode.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading shipping mode details...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl w-full min-w-0">
      {/* Page Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit
                  ? 'Add Shipping Mode'
                  : isEditing
                  ? `Edit: ${shippingName}`
                  : shippingName || 'Shipping Mode Details'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'Configure delivery timelines, scope, and weight/dimension/price-based rates'
                  : 'Delivery timelines, scope, and dynamic pricing tiers'}
              </p>
            </div>
          </div>
        </div>

        {isEdit && (
          <div className="flex items-center space-x-2 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {/* Read-Only View Mode vs Edit/Add Form */}
      {!isEditing && isEdit ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Shipping Name</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{shippingName}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Shipping Time</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">{shippingTime}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Delivery Time</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">{deliveryTime}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Scope</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">{scope}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Instant Shipping</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">
                {isInstantShipping ? 'Enabled' : 'Disabled'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Free Shipping</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">
                {isFreeShipping ? 'Enabled' : 'Disabled'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Pricing Details ({pricingRules.length} Tiers)
            </h4>
            <div className="space-y-2">
              {pricingRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs"
                >
                  <div>
                    <span className="text-[10px] text-slate-400 block">Weight (g)</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rule.minWeight} – {rule.maxWeight} g
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Dimensions (cm)</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rule.length} × {rule.width} × {rule.height}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Price Range</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      ₹{rule.minPrice} – ₹{rule.maxPrice}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Shipping Charge</span>
                    <span className="font-bold text-sky-600 dark:text-sky-400">₹{rule.shippingCharge}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Courier Charge</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{rule.courierShippingCharge}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
      >
        {/* Basic Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Shipping Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={shippingName}
              onChange={(e) => setShippingName(e.target.value)}
              placeholder="e.g. Instant Shipping, Economy Shipping"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Shipping Time <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={shippingTime}
              onChange={(e) => setShippingTime(e.target.value)}
              placeholder="e.g. 15 Minutes, 1 Day"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Delivery Time <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={deliveryTime}
              onChange={(e) => setDeliveryTime(e.target.value)}
              placeholder="e.g. With in 59 Minutes, With in 7 Days"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Toggles Row */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Instant Shipping Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center space-x-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Instant Shipping
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isInstantShipping}
                disabled={anotherInstantActive}
                onClick={() => setIsInstantShipping((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                  anotherInstantActive
                    ? 'bg-slate-200 dark:bg-slate-700 cursor-not-allowed opacity-60'
                    : isInstantShipping
                    ? 'bg-sky-600 cursor-pointer'
                    : 'bg-slate-300 dark:bg-slate-600 cursor-pointer'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    isInstantShipping ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Free Shipping Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center space-x-2">
                <Gift className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Free Shipping
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isFreeShipping}
                onClick={() => setIsFreeShipping((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  isFreeShipping ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    isFreeShipping ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {anotherInstantActive && (
            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-start space-x-1.5 px-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {instantShippingMode.shippingName} is already set as instant shipping method. You must unselect it as instant shipping method before setting this up.
              </span>
            </p>
          )}
        </div>

        {/* Scope of Shipping */}
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Scope of Shipping <span className="text-rose-500">*</span>
          </label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
          >
            {SCOPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Pricing Details */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Pricing Details (Dynamic Conditions)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Define weight (g), dimensions (cm), order price (Rs.), shipping charge, and courier charge per tier
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddCondition}
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors shadow-xs shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add More Conditions</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {pricingRules.map((rule, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Condition #{idx + 1}
                  </span>
                  {pricingRules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCondition(idx)}
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center space-x-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Weight Range (Grams)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder="Min"
                        value={rule.minWeight}
                        onChange={(e) => handleRuleChange(idx, 'minWeight', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Max"
                        value={rule.maxWeight}
                        onChange={(e) => handleRuleChange(idx, 'maxWeight', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Dimension L×W×H (CMs)
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      <input
                        type="number"
                        min="0"
                        placeholder="L"
                        value={rule.length}
                        onChange={(e) => handleRuleChange(idx, 'length', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="W"
                        value={rule.width}
                        onChange={(e) => handleRuleChange(idx, 'width', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="H"
                        value={rule.height}
                        onChange={(e) => handleRuleChange(idx, 'height', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Price Range (Rs.)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder="Min"
                        value={rule.minPrice}
                        onChange={(e) => handleRuleChange(idx, 'minPrice', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Max"
                        value={rule.maxPrice}
                        onChange={(e) => handleRuleChange(idx, 'maxPrice', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Shipping Charge (Rs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={rule.shippingCharge}
                      onChange={(e) => handleRuleChange(idx, 'shippingCharge', e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Courier Charge (Rs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={rule.courierShippingCharge}
                      onChange={(e) =>
                        handleRuleChange(idx, 'courierShippingCharge', e.target.value)
                      }
                      className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Form Footer */}
        <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => (isEdit && isEditing ? setIsEditing(false) : onBack())}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 inline-flex items-center space-x-1.5"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{isEdit ? 'Update Shipping Mode' : 'Save Shipping Mode'}</span>
          </button>
        </div>
      </form>
      )}

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Shipping Mode"
        message={`Are you sure you want to delete "${shippingName}"? This will remove all its dynamic pricing tiers.`}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
