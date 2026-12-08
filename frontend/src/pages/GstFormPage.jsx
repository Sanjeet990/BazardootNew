import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  RefreshCw,
  Save,
  Edit,
  Receipt,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { setPageMeta } from '../utils/seo';

export default function GstFormPage({ gstId, initialGst = 'view', onBack }) {
  const isEdit = Boolean(gstId && gstId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialGst === 'edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [label, setLabel] = useState('');
  const [rate, setRate] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setIsEditing(!isEdit || initialGst === 'edit');
  }, [isEdit, initialGst]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        if (isEdit) {
          const res = await apiClient.get(`/api/gst/${gstId}`);
          if (!active) return;
          const slab = res.data?.data;
          if (slab) {
            setLabel(slab.label || '');
            setRate(String(slab.rate ?? 0));
            setDescription(slab.description || '');
            setIsActive(Boolean(slab.isActive));
          }
        } else {
          setLabel('');
          setRate('');
          setDescription('');
          setIsActive(true);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load GST slab.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, gstId]);

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - ${!isEdit ? 'Add GST Slab' : isEditing ? 'Edit GST Slab' : 'GST Slab Details'}`,
      description: 'Manage Indian GST rate slabs used across the Bazardoot catalog.',
      keywords: 'bazardoot, GST, tax slab, India, catalog',
    });
  }, [isEdit, isEditing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericRate = Number(rate);
    if (!label.trim()) {
      toast.warning('Please enter a GST label.');
      return;
    }
    if (!Number.isFinite(numericRate) || numericRate < 0 || numericRate > 100) {
      toast.warning('Enter a GST rate between 0 and 100.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        label: label.trim(),
        rate: numericRate,
        description: description.trim(),
        isActive,
      };
      if (isEdit) {
        await apiClient.put(`/api/gst/${gstId}`, payload);
        toast.success('GST slab updated successfully.');
      } else {
        await apiClient.post('/api/gst', payload);
        toast.success('GST slab created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save GST slab.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/gst/${gstId}`);
      toast.success(`"${label}" deleted successfully.`);
      setDeleteModalOpen(false);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete GST slab.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading GST slab...</span>
      </div>
    );
  }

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
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit ? 'Add GST Slab' : isEditing ? `Edit: ${label || 'GST Slab'}` : label || 'GST Slab Details'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Indian GST rate configuration for catalog categories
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
              <p className="text-[11px] font-semibold text-slate-400 uppercase">GST Rate</p>
              <p className="mt-1 text-sm font-bold text-amber-600 dark:text-amber-400">{rate}%</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Label</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{label}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Status</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                GST Label <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. GST 18%"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Rate (%) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                max="100"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="e.g. 18"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Where this GST slab applies..."
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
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
              <span>{isEdit ? 'Update GST Slab' : 'Save GST Slab'}</span>
            </button>
          </div>
        </form>
      )}

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete GST Slab"
        message={`Delete "${label}"? Categories using this slab will fall back to no default GST.`}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
