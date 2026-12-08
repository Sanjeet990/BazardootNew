import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  RefreshCw,
  Save,
  Edit,
  Store,
  IndianRupee,
  Percent,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { setPageMeta } from '../utils/seo';
import { ROLE_META, formatCommission } from './CommissionsPage';

const ROLE_OPTIONS = [
  { value: 'seller', label: 'Sellers / Merchants' },
  { value: 'franchise', label: 'Franchises' },
  { value: 'delivery_partner', label: 'Delivery Agents (Doots)' },
];

export default function CommissionFormPage({ commissionId, initialCommission = 'view', onBack }) {
  const isEdit = Boolean(commissionId && commissionId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialCommission === 'edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [role, setRole] = useState('seller');
  const [commissionType, setCommissionType] = useState('flat');
  const [amount, setAmount] = useState('0');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [takenRoles, setTakenRoles] = useState([]);

  useEffect(() => {
    setIsEditing(!isEdit || initialCommission === 'edit');
  }, [isEdit, initialCommission]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        const [detailRes, listRes] = await Promise.all([
          isEdit
            ? apiClient.get(`/api/commissions/${commissionId}`)
            : Promise.resolve(null),
          apiClient.get('/api/commissions', { params: { page: 1, limit: 100 } }),
        ]);
        if (!active) return;

        setTakenRoles(
          (listRes?.data?.data || [])
            .filter((entry) => entry.role !== detailRes?.data?.data?.role)
            .map((entry) => entry.role)
        );

        const entry = detailRes?.data?.data;
        if (entry) {
          setRole(entry.role || 'seller');
          setCommissionType(entry.commissionType || 'flat');
          setAmount(String(entry.amount ?? 0));
          setDescription(entry.description || '');
          setIsActive(Boolean(entry.isActive));
        } else {
          setRole('seller');
          setCommissionType('flat');
          setAmount('0');
          setDescription('');
          setIsActive(true);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load commission configuration.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, commissionId]);

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - ${!isEdit ? 'Add Commission' : isEditing ? 'Edit Commission' : 'Commission Details'}`,
      description: 'Configure platform commissions for sellers, franchises and delivery partners.',
      keywords: 'bazardoot, commission, seller, franchise, delivery partner, doot',
    });
  }, [isEdit, isEditing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      toast.warning('Enter a valid non-negative commission amount.');
      return;
    }
    if (commissionType === 'percent' && numericAmount > 100) {
      toast.warning('Percentage commission cannot exceed 100%.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        role,
        commissionType,
        amount: numericAmount,
        description: description.trim(),
        isActive,
      };
      if (isEdit) {
        await apiClient.put(`/api/commissions/${commissionId}`, payload);
        toast.success('Commission configuration updated successfully.');
      } else {
        await apiClient.post('/api/commissions', payload);
        toast.success('Commission configuration created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save commission configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/commissions/${commissionId}`);
      toast.success('Commission configuration deleted successfully.');
      setDeleteModalOpen(false);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete commission configuration.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading commission configuration...</span>
      </div>
    );
  }

  const meta = ROLE_META[role] || { label: role, icon: Store };
  const RoleIcon = meta.icon;

  return (
    <div className="space-y-5 max-w-4xl w-full min-w-0">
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
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit
                  ? 'Add Commission'
                  : isEditing
                    ? `Edit: ${meta.label}`
                    : `${meta.label} Commission`}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Platform commission configuration for partner payouts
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

      {!isEditing && isEdit ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Partner Type</p>
              <div className="mt-1 flex items-center space-x-2">
                <RoleIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">{meta.label}</p>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Commission</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {formatCommission({ amount, commissionType })}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {commissionType === 'percent' ? 'Percentage of order value' : 'Flat amount per order'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Status</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {isActive ? 'Active' : 'Inactive'}
              </p>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Description</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {description || '—'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          {/* Partner Role */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Partner Type <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ROLE_OPTIONS.map((option) => {
                const OptionIcon = ROLE_META[option.value]?.icon || Store;
                const disabled = isEdit ? option.value !== role : takenRoles.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => setRole(option.value)}
                    className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl border text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                      role === option.value
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-sky-300 dark:hover:border-sky-700'
                    }`}
                  >
                    <OptionIcon className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] font-semibold leading-tight">{option.label}</span>
                  </button>
                );
              })}
            </div>
            {!isEdit && takenRoles.length > 0 && (
              <p className="text-[10px] text-slate-400">
                Roles that already have a configuration cannot be selected. Edit them instead.
              </p>
            )}
          </div>

          {/* Commission Type */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Commission Type
            </label>
            <div className="grid grid-cols-2 gap-2 max-w-md">
              {[
                { value: 'flat', label: 'Flat Amount (₹)', icon: IndianRupee },
                { value: 'percent', label: 'Percentage (%)', icon: Percent },
              ].map((option) => {
                const OptionIcon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setCommissionType(option.value)}
                    className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                      commissionType === option.value
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-300 dark:hover:border-sky-700'
                    }`}
                  >
                    <OptionIcon className="w-3.5 h-3.5" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-1.5 max-w-md">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Commission Amount <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              {commissionType === 'flat' ? (
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              ) : (
                <Percent className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              )}
              <input
                type="number"
                min="0"
                max={commissionType === 'percent' ? 100 : undefined}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={commissionType === 'percent' ? 'e.g. 2.5' : 'e.g. 20'}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <p className="text-[10px] text-slate-400">
              {commissionType === 'percent'
                ? 'Percentage of the order value charged as platform commission (0–100).'
                : 'Fixed amount in INR charged as platform commission per order.'}
            </p>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Notes about when this commission applies..."
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Status */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Status</h4>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Active</span>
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
              <span>{isEdit ? 'Update Commission' : 'Save Commission'}</span>
            </button>
          </div>
        </form>
      )}

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Commission Configuration"
        message={`Delete the commission configuration for "${meta.label}"? This cannot be undone.`}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
