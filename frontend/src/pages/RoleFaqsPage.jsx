import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  HelpCircle,
  Plus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  Power,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

/**
 * Add / Edit FAQ Modal
 */
function FaqFormModal({ isOpen, roleId, roleName, faqToEdit = null, onClose, onSuccess }) {
  const isEditing = Boolean(faqToEdit);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (faqToEdit) {
      setQuestion(faqToEdit.question || '');
      setAnswer(faqToEdit.answer || '');
      setIsActive(faqToEdit.isActive !== false);
    } else {
      setQuestion('');
      setAnswer('');
      setIsActive(true);
    }
  }, [isOpen, faqToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) {
      toast.warning('Please enter both the FAQ question and answer');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        question: question.trim(),
        answer: answer.trim(),
        isActive,
      };
      if (isEditing) {
        await apiClient.put(`/api/roles/${roleId}/faqs/${faqToEdit._id}`, payload);
        toast.success('FAQ updated successfully');
      } else {
        await apiClient.post(`/api/roles/${roleId}/faqs`, payload);
        toast.success(`FAQ added for ${roleName}`);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save FAQ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-sm">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit FAQ' : 'Add New FAQ'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Role: <span className="font-semibold text-slate-700 dark:text-slate-200">{roleName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Question *
              </label>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. How do I update my serviceable PIN codes?"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Answer *
              </label>
              <textarea
                rows={5}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Provide a clear, detailed answer for users with this role..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500 leading-relaxed"
                required
              />
            </div>

            <div
              onClick={() => setIsActive((prev) => !prev)}
              className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between cursor-pointer hover:border-purple-400 transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  FAQ Visibility Status
                </p>
                <p className="text-[11px] text-slate-400">
                  {isActive ? 'Enabled and visible to users in this role.' : 'Disabled and hidden from users.'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  isActive
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isActive ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Update FAQ' : 'Save FAQ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Manage FAQs for a specific User Role page
 */
export default function RoleFaqsPage({ roleId, onBackToRoles }) {
  const [roleInfo, setRoleInfo] = useState(null);
  const [faqs, setFaqs] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [totalActive, setTotalActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [faqToEdit, setFaqToEdit] = useState(null);
  const [faqToDelete, setFaqToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const fetchFaqs = useCallback(async () => {
    if (!roleId) {
      setError('No Role ID provided');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(`/api/roles/${roleId}/faqs`, {
        params: { search, status: statusFilter },
      });
      const data = res.data?.data;
      setRoleInfo(data?.role || null);
      setFaqs(data?.faqs || []);
      setTotalAll(data?.totalAll || 0);
      setTotalActive(data?.totalActive || 0);

      const label = data?.role?.displayName || data?.role?.name || 'Role';
      setPageMeta({
        title: `Bazardoot - Manage FAQs: ${label}`,
        description: `Add, edit, enable, disable, and delete FAQs for ${label}.`,
        keywords: `role faqs, ${label}, bazardoot`,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load FAQs for this role');
    } finally {
      setLoading(false);
    }
  }, [roleId, search, statusFilter]);

  useEffect(() => {
    fetchFaqs();
  }, [fetchFaqs]);

  const handleToggleFaq = async (faq) => {
    setTogglingId(faq._id);
    try {
      const res = await apiClient.patch(`/api/roles/${roleId}/faqs/${faq._id}/toggle`, {
        isActive: faq.isActive === false,
      });
      toast.success(res.data?.message || 'FAQ status updated');
      fetchFaqs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update FAQ status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!faqToDelete) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/roles/${roleId}/faqs/${faqToDelete._id}`);
      toast.success('FAQ deleted successfully');
      setFaqToDelete(null);
      fetchFaqs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete FAQ');
    } finally {
      setDeleting(false);
    }
  };

  const roleLabel = roleInfo?.displayName || roleInfo?.name || 'User Role';

  if (error && !roleInfo) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertCircle className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">{error}</p>
        <button
          type="button"
          onClick={onBackToRoles}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to User Roles</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Top Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <button
            type="button"
            onClick={onBackToRoles}
            className="min-h-[40px] inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Roles</span>
          </button>

          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  Manage FAQs for {roleLabel}
                </h2>
                {roleInfo?.name && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70">
                    {roleInfo.name}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Add, edit, enable/disable, or delete frequently asked questions for {roleLabel} accounts
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            Total: {totalAll}
          </span>
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
            Enabled: {totalActive}
          </span>
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            Disabled: {Math.max(0, totalAll - totalActive)}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => {
              setFaqToEdit(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add FAQ</span>
          </button>

          <button
            type="button"
            onClick={fetchFaqs}
            disabled={loading}
            title="Refresh FAQs"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question or answer..."
              className="w-48 sm:w-64 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Enabled</option>
            <option value="inactive">Disabled</option>
          </select>
        </div>
      </div>

      {/* FAQs List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex-1 flex flex-col overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading FAQs for {roleLabel}...</div>
        ) : faqs.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {faqs.map((faq, idx) => {
              const enabled = faq.isActive !== false;
              const isToggling = togglingId === faq._id;

              return (
                <div
                  key={faq._id}
                  className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 even:bg-slate-50/40 dark:even:bg-slate-800/20"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {faq.question}
                      </h3>
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          enabled
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {enabled ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        <span>{enabled ? 'Enabled' : 'Disabled'}</span>
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {faq.answer}
                    </p>
                  </div>

                  {/* Row Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFaq(faq)}
                      disabled={isToggling}
                      className={`min-h-[36px] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                        enabled
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{isToggling ? 'Updating...' : enabled ? 'Disable' : 'Enable'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFaqToEdit(faq);
                        setFormModalOpen(true);
                      }}
                      className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5 text-purple-500" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFaqToDelete(faq)}
                      className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center space-y-3 flex-1 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {search || statusFilter !== 'all' ? 'No FAQs match your filters' : `No FAQs added for ${roleLabel} yet`}
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm">
                Create helpful FAQs to guide {roleLabel} users through onboarding, policies, and daily operations.
              </p>
            </div>
            {!search && statusFilter === 'all' && (
              <button
                type="button"
                onClick={() => {
                  setFaqToEdit(null);
                  setFormModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First FAQ</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit FAQ Modal */}
      <FaqFormModal
        isOpen={formModalOpen}
        roleId={roleId}
        roleName={roleLabel}
        faqToEdit={faqToEdit}
        onClose={() => {
          setFormModalOpen(false);
          setFaqToEdit(null);
        }}
        onSuccess={fetchFaqs}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(faqToDelete)}
        title="Delete FAQ"
        message={`Are you sure you want to permanently delete this FAQ from ${roleLabel}?`}
        itemName={faqToDelete?.question || ''}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setFaqToDelete(null)}
      />
    </div>
  );
}
