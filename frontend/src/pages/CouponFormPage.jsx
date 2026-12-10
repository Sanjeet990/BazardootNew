import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  RefreshCw,
  Save,
  Edit,
  Ticket,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import AiAssistModal, { AiAssistButton } from '../components/AiAssistModal';

export default function CouponFormPage({ couponId, initialCoupon = 'view', onBack }) {
  const isEdit = Boolean(couponId && couponId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialCoupon === 'edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalAction, setModalAction] = useState(null); // 'delete' | 'invalidate'
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrderAmount, setMinOrderAmount] = useState('');
  const [maxOrderAmount, setMaxOrderAmount] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [userScope, setUserScope] = useState('all');
  const [specificUserId, setSpecificUserId] = useState('');
  const [productScope, setProductScope] = useState('all');
  const [productIds, setProductIds] = useState('');
  const [categoryIds, setCategoryIds] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setIsEditing(!isEdit || initialCoupon === 'edit');
  }, [isEdit, initialCoupon]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        if (isEdit) {
          const res = await apiClient.get(`/api/coupons/${couponId}`);
          if (!active) return;
          const coupon = res.data?.data;
          if (coupon) {
            setCode(coupon.code || '');
            setDescription(coupon.description || '');
            setDiscountType(coupon.discountType || 'flat');
            setDiscountValue(coupon.discountValue ?? '');
            setMinOrderAmount(coupon.minOrderAmount ?? '');
            setMaxOrderAmount(coupon.maxOrderAmount ?? '');
            setValidFrom(coupon.validFrom ? new Date(coupon.validFrom).toISOString().slice(0, 16) : '');
            setValidTo(coupon.validTo ? new Date(coupon.validTo).toISOString().slice(0, 16) : '');
            setUserScope(coupon.userScope || 'all');
            setSpecificUserId(coupon.specificUserId || '');
            setProductScope(coupon.productScope || 'all');
            setProductIds((Array.isArray(coupon.productIds) ? coupon.productIds : []).map((p) => String(p)).join(', '));
            setCategoryIds((Array.isArray(coupon.categoryIds) ? coupon.categoryIds : []).map((c) => String(c)).join(', '));
            setSellerId(coupon.sellerId || '');
            setSellerName(coupon.sellerName || '');
            setIsActive(Boolean(coupon.isActive));
          }
        } else {
          setCode('');
          setDescription('');
          setDiscountType('flat');
          setDiscountValue('');
          setMinOrderAmount('');
          setMaxOrderAmount('');
          setValidFrom('');
          setValidTo('');
          setUserScope('all');
          setSpecificUserId('');
          setProductScope('all');
          setProductIds('');
          setCategoryIds('');
          setSellerId('');
          setSellerName('');
          setIsActive(true);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load coupon.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, couponId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.warning('Please fill in the Coupon Code.');
      return;
    }
    if (!discountValue || Number(discountValue) <= 0) {
      toast.warning('Please fill in a valid Discount Value.');
      return;
    }
    if (!validFrom || !validTo) {
      toast.warning('Please fill in the Valid From and Valid To date times.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code,
        description,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount) || 0,
        maxOrderAmount: Number(maxOrderAmount) || 0,
        validFrom: new Date(validFrom).toISOString(),
        validTo: new Date(validTo).toISOString(),
        userScope,
        specificUserId: userScope === 'specific' ? specificUserId || null : null,
        productScope,
        productIds: productScope === 'specific' ? productIds.split(',').map((p) => p.trim()).filter(Boolean) : [],
        categoryIds: productScope === 'specific' ? categoryIds.split(',').map((c) => c.trim()).filter(Boolean) : [],
        sellerId: sellerId || null,
        sellerName,
        isActive,
      };

      if (isEdit) {
        await apiClient.put(`/api/coupons/${couponId}`, payload);
        toast.success('Coupon updated successfully.');
      } else {
        await apiClient.post('/api/coupons', payload);
        toast.success('Coupon created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/coupons/${couponId}`);
      toast.success(`Coupon "${code}" deleted successfully.`);
      setDeleteModalOpen(false);
      setModalAction(null);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAiApply = (result) => {
    if (result && typeof result === 'object' && result.description) {
      setDescription(String(result.description));
      toast.success('AI coupon description applied. Review before saving.');
    }
  };

  const aiFields = [
    {
      key: 'notes',
      label: 'Coupon notes / audience',
      type: 'textarea',
      rows: 3,
      defaultValue: '',
      placeholder: 'e.g. First order coupon for new customers in Pune, excludes electronics, no minimum order.',
    },
    {
      key: 'tone',
      label: 'Tone',
      type: 'select',
      options: ['Professional', 'Friendly', 'Urgent', 'Premium'],
      defaultValue: 'Friendly',
    },
  ];

  const aiContext = {
    code,
    discountType,
    discountValue,
    minOrderAmount,
    maxOrderAmount,
    validFrom,
    validTo,
    userScope,
    productScope,
    sellerName,
    currentDescription: description,
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading coupon details...</span>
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
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit ? 'Add Coupon' : isEditing ? `Edit: ${code || 'Coupon'}` : code || 'Coupon Details'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'Configure the coupon, discount, order conditions and validity'
                  : 'Coupon details, discount, order conditions and validity'}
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
              onClick={() => {
                setModalAction('delete');
                setDeleteModalOpen(true);
              }}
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
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Coupon Code</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{code}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Discount</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {discountType === 'percent' ? `${discountValue}% OFF` : `₹${discountValue} OFF`}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Order Window</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {validFrom ? new Date(validFrom).toLocaleString() : '—'} → {validTo ? new Date(validTo).toLocaleString() : '—'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">User Scope</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white uppercase">{userScope}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Product Scope</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white uppercase">{productScope}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Status</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">{isActive ? 'Active' : 'Inactive'}</p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          {/* Basic Coupon Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Coupon Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. SAVE20"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <AiAssistButton compact label="AI write" onClick={() => setAiOpen(true)} />
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Short description of this coupon..."
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Discount Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                <option value="flat">Flat (Rs off)</option>
                <option value="percent">Percentage (% off)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Discount Value <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percent' ? 'e.g. 10' : 'e.g. 100'}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Order & Validity Conditions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Min Order Amount (Rs.)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Max Order Amount (Rs.)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={maxOrderAmount}
                onChange={(e) => setMaxOrderAmount(e.target.value)}
                placeholder="0 = no cap"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Valid From Date Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Valid To Date Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                User Scope
              </label>
              <select
                value={userScope}
                onChange={(e) => setUserScope(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                <option value="all">All Users (anyone holding the coupon)</option>
                <option value="specific">Specific User</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Product Scope
              </label>
              <select
                value={productScope}
                onChange={(e) => setProductScope(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                <option value="all">All Products</option>
                <option value="specific">Specific Products / Categories</option>
              </select>
            </div>
          </div>

          {userScope === 'specific' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Specific User ID
              </label>
              <input
                type="text"
                value={specificUserId}
                onChange={(e) => setSpecificUserId(e.target.value)}
                placeholder="User id"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          )}

          {productScope === 'specific' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Product IDs (comma separated)
                </label>
                <input
                  type="text"
                  value={productIds}
                  onChange={(e) => setProductIds(e.target.value)}
                  placeholder="e.g. 6612..., 6613..."
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Category IDs (comma separated)
                </label>
                <input
                  type="text"
                  value={categoryIds}
                  onChange={(e) => setCategoryIds(e.target.value)}
                  placeholder="e.g. 6612..., 6613..."
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          )}

          {/* Seller scoping */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Seller
              </label>
              <input
                type="text"
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                placeholder="Seller user id (empty = available for everyone)"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Seller Name
              </label>
              <input
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="Seller name"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Status</h4>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Active</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                  isActive ? 'bg-sky-600 cursor-pointer' : 'bg-slate-300 dark:bg-slate-600 cursor-pointer'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    isActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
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
              <span>{isEdit ? 'Update Coupon' : 'Save Coupon'}</span>
            </button>
          </div>
        </form>
      )}

      <AiAssistModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        taskId="coupon_description"
        title="AI Coupon Description"
        description="Write a short, accurate coupon description using the code, discount and validity already filled in."
        fields={aiFields}
        context={aiContext}
        onApply={handleAiApply}
        applyLabel="Use this description"
      />
      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Coupon"
        message={`Are you sure you want to delete the coupon "${code}"?`}
        onClose={() => {
          setDeleteModalOpen(false);
          setModalAction(null);
        }}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
