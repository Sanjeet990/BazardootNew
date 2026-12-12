import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  Ban,
  RefreshCw,
  Save,
  Edit,
  Tag,
  Search,
  X,
  Store,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import { getRegionalScope, locationInRegionalScope, formatRegionalScopeLabel } from '../utils/regionalScope';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import AiAssistModal, { AiAssistButton } from '../components/AiAssistModal';

export default function OfferFormPage({ offerId, initialOffer = 'view', onBack }) {
  const { user, activeRole } = useAuth();
  const regionalScope = getRegionalScope(user, activeRole);
  const isRegionalManager = regionalScope.isRegionalManager;
  const requiredRegionalScope =
    regionalScope.role === 'spm' ? 'state' : regionalScope.role === 'dpm' ? 'district' : null;
  const isEdit = Boolean(offerId && offerId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialOffer === 'edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalAction, setModalAction] = useState(null); // 'delete' | 'invalidate'
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [scope, setScope] = useState('global');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [sellerQuery, setSellerQuery] = useState('');
  const [sellerResults, setSellerResults] = useState([]);
  const [sellerSearching, setSellerSearching] = useState(false);
  const [sellerDropdownOpen, setSellerDropdownOpen] = useState(false);
  const sellerBoxRef = useRef(null);

  const [statesList, setStatesList] = useState([]);
  const [statesLoading, setStatesLoading] = useState(false);

  const [isActive, setIsActive] = useState(true);

  // Regional managers (SPM/DPM) may only create offers inside their own
  // jurisdiction: SPM -> state-scoped, DPM -> district-scoped. When editing
  // an existing seller-scoped offer targeting an in-region seller, the
  // seller scope stays available (the backend enforces the same rule).
  const allowedScopeOptions = !isRegionalManager
    ? ['global', 'state', 'district', 'seller']
    : [...new Set([requiredRegionalScope, scope === 'seller' ? 'seller' : null].filter(Boolean))];
  const regionalScopeLabel = formatRegionalScopeLabel(regionalScope);
  const allowedStateNames =
    regionalScope.role === 'spm'
      ? regionalScope.states
      : regionalScope.role === 'dpm'
        ? [...new Set(regionalScope.districts.map((d) => d.state))]
        : [];
  const normName = (v) => String(v || '').trim().toLowerCase();
  const filteredStatesList = isRegionalManager
    ? statesList.filter((s) => allowedStateNames.some((ast) => normName(ast) === normName(s.name)))
    : statesList;
  // Mirror of the backend manage check for the Edit/Delete/Invalidate buttons:
  // global (and cross-role) offers are view-only for regional managers.
  const canManageThisOffer =
    !isRegionalManager ||
    (scope === 'state' &&
      regionalScope.role === 'spm' &&
      locationInRegionalScope(regionalScope, state, '')) ||
    (scope === 'district' &&
      regionalScope.role === 'dpm' &&
      locationInRegionalScope(regionalScope, state, district)) ||
    scope === 'seller';

  useEffect(() => {
    setIsEditing(!isEdit || initialOffer === 'edit');
  }, [isEdit, initialOffer]);

  // New offers by regional managers always start at their required scope.
  useEffect(() => {
    if (!isEdit && isRegionalManager && requiredRegionalScope) {
      setScope((prev) => (allowedScopeOptions.includes(prev) ? prev : requiredRegionalScope));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, isRegionalManager, requiredRegionalScope]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (sellerBoxRef.current && !sellerBoxRef.current.contains(event.target)) {
        setSellerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchStates() {
      setStatesLoading(true);
      try {
        const res = await apiClient.get('/api/states');
        if (!active) return;
        setStatesList(Array.isArray(res.data?.data?.states) ? res.data.data.states : []);
      } catch {
        if (active) setStatesList([]);
      } finally {
        if (active) setStatesLoading(false);
      }
    }
    fetchStates();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isEditing || scope !== 'seller') return;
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
        const res = await apiClient.get('/api/offers/lookup/sellers', { params: { search: q } });
        if (!active) return;
        setSellerResults(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch {
        if (active) setSellerResults([]);
      } finally {
        if (active) setSellerSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sellerQuery, isEditing, scope]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        if (isEdit) {
          const res = await apiClient.get(`/api/offers/${offerId}`);
          if (!active) return;
          const offer = res.data?.data;
          if (offer) {
            const sellerObj = offer.sellerId && typeof offer.sellerId === 'object' ? offer.sellerId : null;
            const sellerIdValue = sellerObj ? sellerObj._id : (offer.sellerId || '');
            const resolvedSellerName = offer.sellerName || sellerObj?.sellerStoreAddress?.businessName || sellerObj?.name || '';

            setName(offer.name || '');
            setDescription(offer.description || '');
            setDiscountType(offer.discountType || 'flat');
            setDiscountValue(offer.discountValue ?? '');
            setStartDate(offer.startDate ? new Date(offer.startDate).toISOString().slice(0, 16) : '');
            setEndDate(offer.endDate ? new Date(offer.endDate).toISOString().slice(0, 16) : '');
            setScope(offer.scope || 'global');
            setState(offer.state || '');
            setDistrict(offer.district || '');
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
            setIsActive(Boolean(offer.isActive));
          }
        } else {
          setName('');
          setDescription('');
          setDiscountType('flat');
          setDiscountValue('');
          setStartDate('');
          setEndDate('');
          setScope(requiredRegionalScope || 'global');
          if (regionalScope.role === 'spm' && regionalScope.states.length === 1) {
            setState(regionalScope.states[0]);
          } else if (regionalScope.role === 'dpm' && regionalScope.districts.length === 1) {
            setState(regionalScope.districts[0].state);
          } else {
            setState('');
          }
          if (regionalScope.role === 'dpm' && regionalScope.districts.length === 1) {
            setDistrict(regionalScope.districts[0].district);
          } else {
            setDistrict('');
          }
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
          toast.error(err.response?.data?.message || 'Failed to load offer.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, offerId]);

  const handleScopeChange = (nextScope) => {
    if (isRegionalManager && !allowedScopeOptions.includes(nextScope)) {
      toast.warning(
        regionalScope.role === 'dpm'
          ? 'DPM offers must be district scoped to your assigned district(s).'
          : 'SPM offers must be state scoped to your assigned state(s).',
      );
      return;
    }
    setScope(nextScope);
    if (nextScope !== 'state' && nextScope !== 'district') {
      setState('');
      setDistrict('');
    }
    if (nextScope === 'state') {
      setDistrict('');
    }
    if (nextScope !== 'seller') {
      setSellerId('');
      setSellerName('');
      setSelectedSeller(null);
      setSellerQuery('');
      setSellerResults([]);
      setSellerDropdownOpen(false);
    }
  };

  const selectedStateObj = statesList.find((s) => s.name === state) || null;
  const rawDistrictOptions = Array.isArray(selectedStateObj?.districts) ? selectedStateObj.districts : [];
  // DPMs only pick from their assigned district(s) within the selected state.
  const districtOptions =
    regionalScope.role === 'dpm'
      ? rawDistrictOptions.filter((d) =>
          regionalScope.districts.some(
            (dd) => normName(dd.state) === normName(state) && normName(dd.district) === normName(d),
          ),
        )
      : rawDistrictOptions;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Please fill in the Offer Name.');
      return;
    }
    if (!discountValue || Number(discountValue) <= 0) {
      toast.warning('Please fill in a valid Discount Value.');
      return;
    }
    if (!startDate || !endDate) {
      toast.warning('Please fill in the Offer Start Date Time and End Date Time.');
      return;
    }
    if (scope === 'state' && !state) {
      toast.warning('Please select a state.');
      return;
    }
    if (scope === 'district' && (!state || !district)) {
      toast.warning('Please select a state and district.');
      return;
    }
    if (scope === 'seller' && !sellerId) {
      toast.warning('Please select a seller.');
      return;
    }
    if (isRegionalManager && !allowedScopeOptions.includes(scope)) {
      toast.warning(
        regionalScope.role === 'dpm'
          ? 'DPM offers must be district scoped to your assigned district(s).'
          : 'SPM offers must be state scoped to your assigned state(s).',
      );
      return;
    }
    if (
      isRegionalManager &&
      scope !== 'seller' &&
      !locationInRegionalScope(regionalScope, state, district)
    ) {
      toast.warning(
        regionalScope.role === 'dpm'
          ? 'Please select one of your assigned districts.'
          : 'Please select one of your assigned states.',
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        scope,
        state,
        district,
        sellerId: scope === 'seller' ? sellerId || null : null,
        sellerName,
        isActive,
      };

      if (isEdit) {
        await apiClient.put(`/api/offers/${offerId}`, payload);
        toast.success('Offer updated successfully.');
      } else {
        await apiClient.post('/api/offers', payload);
        toast.success('Offer created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/offers/${offerId}`);
      toast.success(`Offer "${name}" deleted successfully.`);
      setDeleteModalOpen(false);
      setModalAction(null);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete offer.');
    } finally {
      setDeleting(false);
    }
  };

  const handleInvalidate = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.put(`/api/offers/${offerId}`, { isActive: false });
      toast.success(`Offer "${name}" invalidated successfully.`);
      setDeleteModalOpen(false);
      setModalAction(null);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to invalidate offer.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAiApply = (result) => {
    if (result && typeof result === 'object' && result.description) {
      setDescription(String(result.description));
      toast.success('AI offer description applied. Review before saving.');
    }
  };

  const aiFields = [
    {
      key: 'notes',
      label: 'Offer notes / audience',
      type: 'textarea',
      rows: 3,
      defaultValue: '',
      placeholder: 'e.g. Festive sale for all sellers in Maharashtra, first-time buyers, free delivery above ₹499.',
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
    name,
    discountType,
    discountValue,
    scope,
    state,
    district,
    startDate,
    endDate,
    currentDescription: description,
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading offer details...</span>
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
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit ? 'Add Offer' : isEditing ? `Edit: ${name || 'Offer'}` : name || 'Offer Details'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'Configure the promotion offer, discount and validity window'
                  : 'Promotion offer details, discount and validity window'}
              </p>
            </div>
          </div>
        </div>

        {isEdit && (
          <div className="flex items-center space-x-2 shrink-0">
            {!isEditing && canManageThisOffer && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            {canManageThisOffer && (
              <>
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
            <button
              type="button"
              onClick={() => {
                setModalAction('invalidate');
                setDeleteModalOpen(true);
              }}
              className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-600 dark:text-amber-400 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors"
            >
              <Ban className="w-4 h-4" />
              <span>Invalidate</span>
            </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Read-Only View Mode vs Edit/Add Form */}
      {!isEditing && isEdit ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Offer Name</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{name}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Discount</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {discountType === 'percent' ? `${discountValue}% OFF` : `₹${discountValue} OFF`}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Validity</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {startDate ? new Date(startDate).toLocaleString() : '—'} → {endDate ? new Date(endDate).toLocaleString() : '—'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Scope</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white uppercase">{scope}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Status</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">{isActive ? 'Active' : 'Inactive'}</p>
            </div>
            {scope === 'state' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">State</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{state || '—'}</p>
              </div>
            )}
            {scope === 'district' && (
              <>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">State</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{state || '—'}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">District</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{district || '—'}</p>
                </div>
              </>
            )}
            {scope === 'seller' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Seller</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                  {selectedSeller?.businessName || selectedSeller?.name || sellerName || '—'}
                </p>
                {(selectedSeller?.email || selectedSeller?.mobile) && (
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {[selectedSeller?.email, selectedSeller?.mobile].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          {/* Basic Offer Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Offer Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Monsoon Mega Sale"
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
                placeholder="Short description of this offer..."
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

          {/* Validity Window */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Offer Start Date Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Offer End Date Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Offer Scope */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Offer Availability Scope</h4>
            {isRegionalManager && regionalScopeLabel && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {regionalScope.role === 'dpm' ? 'District' : 'State'} offers are limited to your assigned{' '}
                {regionalScope.role === 'dpm' ? 'district(s)' : 'state(s)'}: {regionalScopeLabel}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {allowedScopeOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleScopeChange(opt)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wide transition-all ${
                    scope === opt
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            {scope === 'state' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  State <span className="text-rose-500">*</span>
                </label>
                <select
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value);
                    setDistrict('');
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                >
                  <option value="">{statesLoading ? 'Loading states...' : 'Select state'}</option>
                  {state &&
                    !filteredStatesList.some((s) => s.name === state) &&
                    (!isRegionalManager ||
                      allowedStateNames.some((ast) => normName(ast) === normName(state))) && (
                    <option value={state}>{state}</option>
                  )}
                  {filteredStatesList.map((s) => (
                    <option key={s._id || s.code || s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'district' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    State <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      setDistrict('');
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  >
                    <option value="">{statesLoading ? 'Loading states...' : 'Select state'}</option>
                    {state &&
                    !filteredStatesList.some((s) => s.name === state) &&
                    (!isRegionalManager ||
                      allowedStateNames.some((ast) => normName(ast) === normName(state))) && (
                      <option value={state}>{state}</option>
                    )}
                    {filteredStatesList.map((s) => (
                      <option key={s._id || s.code || s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    District <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    disabled={!state}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                  >
                    <option value="">{state ? 'Select district' : 'Select state first'}</option>
                    {district && !districtOptions.includes(district) && (
                      <option value={district}>{district}</option>
                    )}
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {scope === 'seller' && (
              <div ref={sellerBoxRef} className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Seller <span className="text-rose-500">*</span>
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
                          {[selectedSeller?.name && selectedSeller?.businessName ? selectedSeller.name : null, selectedSeller?.email, selectedSeller?.mobile].filter(Boolean).join(' · ') || sellerName || 'Seller linked'}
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

                    <p className="mt-1.5 text-[11px] text-slate-400">Type at least 2 characters to search and select a seller.</p>
                  </>
                )}
              </div>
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
              <span>{isEdit ? 'Update Offer' : 'Save Offer'}</span>
            </button>
          </div>
        </form>
      )}

      <AiAssistModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        taskId="offer_description"
        title="AI Offer Description"
        description="Write a short, accurate offer description using the discount and validity already filled in."
        fields={aiFields}
        context={aiContext}
        onApply={handleAiApply}
        applyLabel="Use this description"
      />
      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title={modalAction === 'invalidate' ? 'Invalidate Offer' : 'Delete Offer'}
        message={
          modalAction === 'invalidate'
            ? `Are you sure you want to invalidate the offer "${name}"? It will immediately stop being applied.`
            : `Are you sure you want to delete the offer "${name}"?`
        }
        onClose={() => {
          setDeleteModalOpen(false);
          setModalAction(null);
        }}
        onConfirm={modalAction === 'invalidate' ? handleInvalidate : handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
