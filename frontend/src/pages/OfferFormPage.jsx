import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  Ban,
  RefreshCw,
  Save,
  Edit,
  Tag,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import AiAssistModal, { AiAssistButton } from '../components/AiAssistModal';

export default function OfferFormPage({ offerId, initialOffer = 'view', onBack }) {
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
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setIsEditing(!isEdit || initialOffer === 'edit');
  }, [isEdit, initialOffer]);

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
            setName(offer.name || '');
            setDescription(offer.description || '');
            setDiscountType(offer.discountType || 'flat');
            setDiscountValue(offer.discountValue ?? '');
            setStartDate(offer.startDate ? new Date(offer.startDate).toISOString().slice(0, 16) : '');
            setEndDate(offer.endDate ? new Date(offer.endDate).toISOString().slice(0, 16) : '');
            setScope(offer.scope || 'global');
            setState(offer.state || '');
            setDistrict(offer.district || '');
            setSellerId(offer.sellerId || '');
            setSellerName(offer.sellerName || '');
            setIsActive(Boolean(offer.isActive));
          }
        } else {
          setName('');
          setDescription('');
          setDiscountType('flat');
          setDiscountValue('');
          setStartDate('');
          setEndDate('');
          setScope('global');
          setState('');
          setDistrict('');
          setSellerId('');
          setSellerName('');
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
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">District</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{district || '—'}</p>
              </div>
            )}
            {scope === 'seller' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Seller</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{sellerName || sellerId || '—'}</p>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {['global', 'state', 'district', 'seller'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setScope(opt)}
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
                  State
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="e.g. Maharashtra"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            )}

            {scope === 'district' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  District
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Pune"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            )}

            {scope === 'seller' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Seller User ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={sellerId}
                    onChange={(e) => setSellerId(e.target.value)}
                    placeholder="Seller user id"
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
