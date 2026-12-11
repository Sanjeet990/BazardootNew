import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  RefreshCw,
  Save,
  Edit,
  Ticket,
  Search,
  X,
  User,
  Store,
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
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState([]);
  const [productSearching, setProductSearching] = useState(false);
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const productBoxRef = useRef(null);

  const [selectedCategories, setSelectedCategories] = useState([]);
  const [categoryQuery, setCategoryQuery] = useState('');
  const [categoryResults, setCategoryResults] = useState([]);
  const [categorySearching, setCategorySearching] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const categoryBoxRef = useRef(null);

  const [sellerId, setSellerId] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [sellerQuery, setSellerQuery] = useState('');
  const [sellerResults, setSellerResults] = useState([]);
  const [sellerSearching, setSellerSearching] = useState(false);
  const [sellerDropdownOpen, setSellerDropdownOpen] = useState(false);
  const sellerBoxRef = useRef(null);

  const [selectedUser, setSelectedUser] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [userSearching, setUserSearching] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userBoxRef = useRef(null);

  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setIsEditing(!isEdit || initialCoupon === 'edit');
  }, [isEdit, initialCoupon]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (sellerBoxRef.current && !sellerBoxRef.current.contains(event.target)) {
        setSellerDropdownOpen(false);
      }
      if (userBoxRef.current && !userBoxRef.current.contains(event.target)) {
        setUserDropdownOpen(false);
      }
      if (productBoxRef.current && !productBoxRef.current.contains(event.target)) {
        setProductDropdownOpen(false);
      }
      if (categoryBoxRef.current && !categoryBoxRef.current.contains(event.target)) {
        setCategoryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    const q = sellerQuery.trim();
    if (q.length < 2) {
      setSellerResults([]);
      setSellerSearching(false);
      return undefined;
    }

    let active = true;
    setSellerSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/api/coupons/lookup/sellers', { params: { search: q } });
        if (!active) return;
        setSellerResults(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (err) {
        if (active) {
          setSellerResults([]);
        }
      } finally {
        if (active) setSellerSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sellerQuery, isEditing]);

  useEffect(() => {
    if (!isEditing || userScope !== 'specific') return;
    const q = userQuery.trim();
    if (q.length < 2) {
      setUserResults([]);
      setUserSearching(false);
      return undefined;
    }

    let active = true;
    setUserSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/api/coupons/lookup/users', { params: { search: q } });
        if (!active) return;
        setUserResults(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (err) {
        if (active) {
          setUserResults([]);
        }
      } finally {
        if (active) setUserSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [userQuery, userScope, isEditing]);

  useEffect(() => {
    if (!isEditing || productScope !== 'specific') return;
    const q = productQuery.trim();
    if (q.length < 2) {
      setProductResults([]);
      setProductSearching(false);
      return undefined;
    }
    let active = true;
    setProductSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/api/coupons/lookup/products', { params: { search: q } });
        if (!active) return;
        setProductResults(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (err) {
        if (active) setProductResults([]);
      } finally {
        if (active) setProductSearching(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [productQuery, productScope, isEditing]);

  useEffect(() => {
    if (!isEditing || productScope !== 'specific') return;
    const q = categoryQuery.trim();
    if (q.length < 1) {
      // allow listing categories with short query? keep simple: require 1 char
      setCategoryResults([]);
      setCategorySearching(false);
      return undefined;
    }
    let active = true;
    setCategorySearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/api/coupons/lookup/categories', { params: { search: q } });
        if (!active) return;
        setCategoryResults(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (err) {
        if (active) setCategoryResults([]);
      } finally {
        if (active) setCategorySearching(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [categoryQuery, productScope, isEditing]);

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
            const sellerObj = coupon.sellerId && typeof coupon.sellerId === 'object' ? coupon.sellerId : null;
            const sellerIdValue = sellerObj ? sellerObj._id : (coupon.sellerId || '');
            const resolvedSellerName = coupon.sellerName || sellerObj?.sellerStoreAddress?.businessName || sellerObj?.name || '';

            const userObj = coupon.specificUserId && typeof coupon.specificUserId === 'object' ? coupon.specificUserId : null;
            const specificUserIdValue = userObj ? userObj._id : (coupon.specificUserId || '');

            setCode(coupon.code || '');
            setDescription(coupon.description || '');
            setDiscountType(coupon.discountType || 'flat');
            setDiscountValue(coupon.discountValue ?? '');
            setMinOrderAmount(coupon.minOrderAmount ?? '');
            setMaxOrderAmount(coupon.maxOrderAmount ?? '');
            setValidFrom(coupon.validFrom ? new Date(coupon.validFrom).toISOString().slice(0, 16) : '');
            setValidTo(coupon.validTo ? new Date(coupon.validTo).toISOString().slice(0, 16) : '');
            setUserScope(coupon.userScope || 'all');
            setSpecificUserId(specificUserIdValue || '');
            setSelectedUser(userObj ? { _id: userObj._id, name: userObj.name || '', email: userObj.email || '', mobile: userObj.mobile || '' } : null);
            setUserQuery('');
            setUserResults([]);
            setUserDropdownOpen(false);
            setProductScope(coupon.productScope || 'all');
            const productIdsArr = (Array.isArray(coupon.productIds) ? coupon.productIds : []).map((p) => String((p && p._id) || p)).filter(Boolean);
            const categoryIdsArr = (Array.isArray(coupon.categoryIds) ? coupon.categoryIds : []).map((c) => String((c && c._id) || c)).filter(Boolean);
            if (productIdsArr.length > 0) {
              const prodDetails = await Promise.all(productIdsArr.map(async (id) => {
                try { const r = await apiClient.get(`/api/products/${id}`); const p = r.data?.data; return p ? { _id: p._id, name: p.name || '', sku: p.sku || '' } : { _id: id, name: id }; } catch { return { _id: id, name: id }; }
              }));
              if (active) setSelectedProducts(prodDetails);
            } else {
              setSelectedProducts([]);
            }
            if (categoryIdsArr.length > 0) {
              const catDetails = await Promise.all(categoryIdsArr.map(async (id) => {
                try { const r = await apiClient.get(`/api/categories/${id}`); const c = r.data?.data; return c ? { _id: c._id, name: c.name || '' } : { _id: id, name: id }; } catch { return { _id: id, name: id }; }
              }));
              if (active) setSelectedCategories(catDetails);
            } else {
              setSelectedCategories([]);
            }
            setProductQuery('');
            setCategoryQuery('');
            setProductResults([]);
            setCategoryResults([]);
            setSellerId(sellerIdValue || '');
            setSellerName(resolvedSellerName || '');
            setSelectedSeller(sellerIdValue ? {
              _id: sellerIdValue,
              name: sellerObj?.name || resolvedSellerName || '',
              email: sellerObj?.email || '',
              mobile: sellerObj?.mobile || '',
              businessName: sellerObj?.sellerStoreAddress?.businessName || '',
            } : null);
            setSellerQuery('');
            setSellerResults([]);
            setSellerDropdownOpen(false);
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
          setSelectedUser(null);
          setUserQuery('');
          setUserResults([]);
          setUserDropdownOpen(false);
          setProductScope('all');
          setSelectedProducts([]);
          setProductQuery('');
          setProductResults([]);
          setProductDropdownOpen(false);
          setSelectedCategories([]);
          setCategoryQuery('');
          setCategoryResults([]);
          setCategoryDropdownOpen(false);
          setSellerId('');
          setSellerName('');
          setSelectedSeller(null);
          setSellerQuery('');
          setSellerResults([]);
          setSellerDropdownOpen(false);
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

  useEffect(() => {
    if (userScope !== 'specific') {
      setSelectedUser(null);
      setSpecificUserId('');
      setUserQuery('');
      setUserResults([]);
      setUserDropdownOpen(false);
    }
  }, [userScope]);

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
    if (userScope === 'specific' && !specificUserId) {
      toast.warning('Please select a specific user for this coupon.');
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
        productIds: productScope === 'specific' ? selectedProducts.map((p) => String(p._id || p)).filter(Boolean) : [],
        categoryIds: productScope === 'specific' ? selectedCategories.map((c) => String(c._id || c)).filter(Boolean) : [],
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
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Seller</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                {selectedSeller?.businessName || selectedSeller?.name || sellerName || 'All sellers / platform'}
              </p>
              {(selectedSeller?.email || selectedSeller?.mobile) && (
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {[selectedSeller?.email, selectedSeller?.mobile].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            {userScope === 'specific' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Specific User</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                  {selectedUser?.name || 'Selected user'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {[selectedUser?.email, selectedUser?.mobile].filter(Boolean).join(' · ') || specificUserId || '—'}
                </p>
              </div>
            )}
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
            <div ref={userBoxRef} className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Specific User <span className="text-rose-500">*</span>
              </label>

              {selectedUser || specificUserId ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/20">
                  <div className="min-w-0 flex items-start gap-2.5">
                    <div className="mt-0.5 w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-sky-100 dark:border-sky-900/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {selectedUser?.name || 'Selected user'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {[selectedUser?.email, selectedUser?.mobile].filter(Boolean).join(' · ') || specificUserId || 'No contact info'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser(null);
                      setSpecificUserId('');
                      setUserQuery('');
                      setUserResults([]);
                      setUserDropdownOpen(false);
                    }}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                    aria-label="Remove selected user"
                    title="Remove selected user"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={userQuery}
                      onChange={(e) => {
                        setUserQuery(e.target.value);
                        setUserDropdownOpen(true);
                      }}
                      onFocus={() => setUserDropdownOpen(true)}
                      placeholder="Search user by name, email, or mobile..."
                      className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                    {userSearching && (
                      <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sky-500 animate-spin" />
                    )}
                  </div>

                  {userDropdownOpen && userQuery.trim().length >= 2 && (
                    <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                      {userSearching ? (
                        <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">Searching users...</div>
                      ) : userResults.length === 0 ? (
                        <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">No users found.</div>
                      ) : (
                        <div className="max-h-56 overflow-y-auto py-1">
                          {userResults.map((u) => (
                            <button
                              key={u._id}
                              type="button"
                              onClick={() => {
                                setSelectedUser(u);
                                setSpecificUserId(u._id);
                                setUserQuery('');
                                setUserResults([]);
                                setUserDropdownOpen(false);
                              }}
                              className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {u.name || 'Unnamed user'}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {[u.email, u.mobile].filter(Boolean).join(' · ') || 'No contact info'}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <p className="mt-1.5 text-[11px] text-slate-400">Type at least 2 characters to search and select a user.</p>
                </>
              )}
            </div>
          )}

          {productScope === 'specific' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Products picker */}
              <div ref={productBoxRef} className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Products
                </label>

                {selectedProducts.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {selectedProducts.map((p) => (
                      <span key={p._id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        <span className="max-w-[180px] truncate">{p.name || p._id}</span>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => setSelectedProducts((prev) => prev.filter((x) => String(x._id) !== String(p._id)))}
                            className="text-sky-500 hover:text-rose-500"
                            aria-label={`Remove ${p.name || 'product'}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {isEditing ? (
                  <>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={productQuery}
                        onChange={(e) => { setProductQuery(e.target.value); setProductDropdownOpen(true); }}
                        onFocus={() => setProductDropdownOpen(true)}
                        placeholder="Search product by name, SKU, brand..."
                        className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      {productSearching && <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sky-500 animate-spin" />}
                    </div>

                    {productDropdownOpen && productQuery.trim().length >= 2 && (
                      <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                        {productSearching ? (
                          <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">Searching products...</div>
                        ) : productResults.length === 0 ? (
                          <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">No products found.</div>
                        ) : (
                          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                            {productResults.map((p) => {
                              const already = selectedProducts.some((x) => String(x._id) === String(p._id));
                              return (
                                <button
                                  key={p._id}
                                  type="button"
                                  onClick={() => {
                                    if (!already) setSelectedProducts((prev) => [...prev, p]);
                                    setProductQuery('');
                                    setProductResults([]);
                                    setProductDropdownOpen(false);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                                  disabled={already}
                                >
                                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {p.name || 'Unnamed product'} {already ? <span className="text-[10px] text-slate-400">(selected)</span> : null}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {[p.sku ? `SKU: ${p.sku}` : null, p.brand || null].filter(Boolean).join(' • ') || 'No SKU/brand'}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] text-slate-400">Type at least 2 characters to search and select products.</p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{selectedProducts.length === 0 ? 'No specific products selected.' : ''}</p>
                )}
              </div>

              {/* Categories picker */}
              <div ref={categoryBoxRef} className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Categories
                </label>

                {selectedCategories.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {selectedCategories.map((c) => (
                      <span key={c._id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900/60 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                        <span className="max-w-[180px] truncate">{c.name || c._id}</span>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => setSelectedCategories((prev) => prev.filter((x) => String(x._id) !== String(c._id)))}
                            className="text-violet-500 hover:text-rose-500"
                            aria-label={`Remove ${c.name || 'category'}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {isEditing ? (
                  <>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={categoryQuery}
                        onChange={(e) => { setCategoryQuery(e.target.value); setCategoryDropdownOpen(true); }}
                        onFocus={() => setCategoryDropdownOpen(true)}
                        placeholder="Search category by name..."
                        className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                      />
                      {categorySearching && <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sky-500 animate-spin" />}
                    </div>

                    {categoryDropdownOpen && categoryQuery.trim().length >= 1 && (
                      <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                        {categorySearching ? (
                          <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">Searching categories...</div>
                        ) : categoryResults.length === 0 ? (
                          <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">No categories found.</div>
                        ) : (
                          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                            {categoryResults.map((c) => {
                              const already = selectedCategories.some((x) => String(x._id) === String(c._id));
                              return (
                                <button
                                  key={c._id}
                                  type="button"
                                  onClick={() => {
                                    if (!already) setSelectedCategories((prev) => [...prev, c]);
                                    setCategoryQuery('');
                                    setCategoryResults([]);
                                    setCategoryDropdownOpen(false);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                                  disabled={already}
                                >
                                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {c.name || 'Unnamed category'} {already ? <span className="text-[10px] text-slate-400">(selected)</span> : null}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] text-slate-400">Type to search and select categories.</p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{selectedCategories.length === 0 ? 'No specific categories selected.' : ''}</p>
                )}
              </div>
            </div>
          )}

          {/* Seller scoping */}
          <div ref={sellerBoxRef} className="relative">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Seller <span className="text-slate-400 font-normal">(optional)</span>
            </label>

            {selectedSeller || sellerId ? (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/20">
                <div className="min-w-0 flex items-start gap-2.5">
                  <div className="mt-0.5 w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {selectedSeller?.businessName || selectedSeller?.name || sellerName || 'Selected seller'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {[
                        selectedSeller?.name && selectedSeller?.businessName ? selectedSeller.name : null,
                        selectedSeller?.email,
                        selectedSeller?.mobile,
                      ].filter(Boolean).join(' · ') || sellerName || 'Seller linked'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSeller(null);
                    setSellerId('');
                    setSellerName('');
                    setSellerQuery('');
                    setSellerResults([]);
                    setSellerDropdownOpen(false);
                  }}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                  aria-label="Remove selected seller"
                  title="Remove selected seller"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={sellerQuery}
                    onChange={(e) => {
                      setSellerQuery(e.target.value);
                      setSellerDropdownOpen(true);
                    }}
                    onFocus={() => setSellerDropdownOpen(true)}
                    placeholder="Search seller by name, business, email, or mobile..."
                    className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                  {sellerSearching && (
                    <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sky-500 animate-spin" />
                  )}
                </div>

                {sellerDropdownOpen && sellerQuery.trim().length >= 2 && (
                  <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                    {sellerSearching ? (
                      <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">Searching sellers...</div>
                    ) : sellerResults.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">No sellers found.</div>
                    ) : (
                      <div className="max-h-56 overflow-y-auto py-1">
                        {sellerResults.map((s) => (
                          <button
                            key={s._id}
                            type="button"
                            onClick={() => {
                              setSelectedSeller(s);
                              setSellerId(s._id);
                              setSellerName(s.businessName || s.name || '');
                              setSellerQuery('');
                              setSellerResults([]);
                              setSellerDropdownOpen(false);
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {s.businessName || s.name || 'Unnamed seller'}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {[s.name && s.businessName ? s.name : null, s.email, s.mobile].filter(Boolean).join(' · ') || 'No contact info'}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <p className="mt-1.5 text-[11px] text-slate-400">Search and select a seller. Leave empty to make the coupon available for everyone.</p>
              </>
            )}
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
