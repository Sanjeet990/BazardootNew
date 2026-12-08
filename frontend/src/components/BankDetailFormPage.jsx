import { useState, useEffect } from 'react';
import { ArrowLeft, Save, Trash2, RefreshCw, CheckCircle2, AlertCircle, Edit } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { INDIAN_BANKS } from '../utils/indianBanks';
import BankLogo from './BankLogo';
import ConfirmDeleteModal from './ConfirmDeleteModal';

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export default function BankDetailFormPage({
  userId,
  userName,
  bankDetail = null,
  initialMode = 'view', // 'view' | 'edit' | 'add'
  isAdmin = true,
  onBack,
  onSaved,
}) {
  const isExisting = Boolean(bankDetail && bankDetail._id);
  const [isEditing, setIsEditing] = useState(!isExisting || initialMode === 'edit');

  const [ifsc, setIfsc] = useState(bankDetail?.ifsc || '');
  const [bankName, setBankName] = useState(bankDetail?.bankName || '');
  const [branchName, setBranchName] = useState(bankDetail?.branchName || '');
  const [accountName, setAccountName] = useState(bankDetail?.accountName || '');
  const [accountNumber, setAccountNumber] = useState(bankDetail?.accountNumber || '');
  const [upiId, setUpiId] = useState(bankDetail?.upiId || '');

  const [lookingUpIfsc, setLookingUpIfsc] = useState(false);
  const [ifscStatus, setIfscStatus] = useState(null); // { type: 'success'|'error', text: string }
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Sync form state when editing target or mode changes
  useEffect(() => {
    setIsEditing(!bankDetail?._id || initialMode === 'edit');
    if (bankDetail && bankDetail._id) {
      setIfsc(bankDetail.ifsc || '');
      setBankName(bankDetail.bankName || '');
      setBranchName(bankDetail.branchName || '');
      setAccountName(bankDetail.accountName || '');
      setAccountNumber(bankDetail.accountNumber || '');
      setUpiId(bankDetail.upiId || '');
      setIfscStatus(null);
    } else {
      setIfsc('');
      setBankName('');
      setBranchName('');
      setAccountName('');
      setAccountNumber('');
      setUpiId('');
      setIfscStatus(null);
    }
  }, [bankDetail, initialMode]);

  // Auto-lookup Bank Name & Branch Name when a valid 11-character IFSC is entered
  useEffect(() => {
    const code = ifsc.trim().toUpperCase();
    if (!code) {
      setIfscStatus(null);
      return;
    }
    if (code.length < 11) {
      setIfscStatus(null);
      return;
    }
    if (!IFSC_REGEX.test(code)) {
      setIfscStatus({ type: 'error', text: 'Invalid IFSC format (e.g. SBIN0000691)' });
      return;
    }

    // Check local fallback first
    for (const bank of INDIAN_BANKS) {
      const localBranch = bank.branches.find((b) => b.ifsc === code);
      if (localBranch) {
        setBankName(bank.name);
        setBranchName(localBranch.name);
        setIfscStatus({ type: 'success', text: `Verified: ${bank.name} — ${localBranch.name}` });
        return;
      }
    }

    let cancelled = false;
    async function lookupIfsc() {
      setLookingUpIfsc(true);
      setIfscStatus(null);
      try {
        const res = await fetch(`https://ifsc.razorpay.com/${code}`);
        if (!res.ok) {
          throw new Error('IFSC not found');
        }
        const data = await res.json();
        if (cancelled) return;
        const resolvedBank = data.BANK || '';
        const resolvedBranch = data.BRANCH || '';
        const locationSuffix = [data.CITY, data.STATE].filter(Boolean).join(', ');
        if (resolvedBank) setBankName(resolvedBank);
        if (resolvedBranch) setBranchName(resolvedBranch);
        setIfscStatus({
          type: 'success',
          text: `Verified: ${resolvedBranch}${locationSuffix ? ` (${locationSuffix})` : ''}`,
        });
      } catch {
        if (!cancelled) {
          setIfscStatus({
            type: 'error',
            text: 'Could not auto-fetch IFSC details. Please verify code or enter bank/branch manually.',
          });
        }
      } finally {
        if (!cancelled) setLookingUpIfsc(false);
      }
    }

    lookupIfsc();
    return () => {
      cancelled = true;
    };
  }, [ifsc]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedIfsc = ifsc.trim().toUpperCase();
    if (
      !normalizedIfsc ||
      !bankName.trim() ||
      !branchName.trim() ||
      !accountName.trim() ||
      !accountNumber.trim()
    ) {
      toast.warning('Please fill in IFSC, Bank Name, Branch Name, Account Name, and Account Number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        bankName: bankName.trim(),
        branchName: branchName.trim(),
        ifsc: normalizedIfsc,
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim(),
        upiId: upiId.trim(),
      };

      const res = isExisting
        ? await apiClient.put(`/api/users/${userId}/bank-details/${bankDetail._id}`, payload)
        : await apiClient.post(`/api/users/${userId}/bank-details`, payload);

      toast.success(
        isExisting ? 'Bank detail updated successfully.' : 'Bank detail added successfully.'
      );
      onSaved(res.data?.data?.bankDetails || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save bank detail.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isExisting) return;
    setDeleting(true);
    try {
      const res = await apiClient.delete(`/api/users/${userId}/bank-details/${bankDetail._id}`);
      toast.success('Bank detail deleted successfully.');
      setDeleteModalOpen(false);
      onSaved(res.data?.data?.bankDetails || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete bank detail.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Bank Details</span>
          </button>
          <div className="flex items-center space-x-2.5">
            <BankLogo bankName={bankName || 'Bank'} size="md" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {!isExisting
                  ? 'Add Bank Account'
                  : isEditing
                  ? 'Edit Bank Account'
                  : 'Bank Account Details'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {userName} • {isEditing ? 'Enter IFSC to auto-populate Bank & Branch' : 'Verified banking information'}
              </p>
            </div>
          </div>
        </div>

        {isExisting && isAdmin && (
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
      {!isEditing && isExisting ? (
        <div className="bg-slate-50/70 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Bank Name</p>
              <div className="mt-1.5 flex items-center space-x-2.5">
                <BankLogo bankName={bankName} size="sm" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">{bankName}</span>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Branch Name</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{branchName}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">IFSC Code</p>
              <p className="mt-1.5 text-sm font-mono font-bold text-sky-600 dark:text-sky-400">{ifsc}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Account Name</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{accountName}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Account Number</p>
              <p className="mt-1.5 text-sm font-mono font-bold text-slate-900 dark:text-white">{accountNumber}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">UPI ID</p>
              <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">{upiId || 'Not provided'}</p>
            </div>
          </div>
        </div>
      ) : (
      <form
        onSubmit={handleSubmit}
        className="bg-slate-50/70 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* IFSC Code (User Input -> Auto-populates Bank & Branch) */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              IFSC Code <span className="text-rose-500">*</span>{' '}
              <span className="text-[10px] font-normal text-slate-400">
                (Enter 11-character IFSC to auto-populate Bank &amp; Branch)
              </span>
            </label>
            <div className="relative max-w-md">
              <input
                type="text"
                required
                maxLength={11}
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="e.g. SBIN0000691"
                className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm font-mono font-bold uppercase text-slate-900 dark:text-white pl-3.5 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
              {lookingUpIfsc && (
                <RefreshCw className="w-4 h-4 text-sky-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>
            {ifscStatus && (
              <p
                className={`mt-1.5 text-[11px] font-medium flex items-center space-x-1.5 ${
                  ifscStatus.type === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {ifscStatus.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{ifscStatus.text}</span>
              </p>
            )}
          </div>

          {/* Bank Name (Auto-populated from IFSC, editable) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Bank Name <span className="text-rose-500">*</span>
            </label>
            <div className="flex items-center space-x-2.5">
              <BankLogo bankName={bankName || 'Bank'} size="sm" />
              <input
                type="text"
                required
                list="indian-banks-datalist"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Auto-populated from IFSC"
                className="flex-1 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
              <datalist id="indian-banks-datalist">
                {INDIAN_BANKS.map((bank) => (
                  <option key={bank.name} value={bank.name} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Branch Name (Auto-populated from IFSC, editable fallback) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Branch Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="Auto-populated from IFSC"
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Account Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Account Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Account holder full name"
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Account Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Account Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Enter bank account number"
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm font-mono text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* UPI ID (Optional) */}
          <div className="md:col-span-2 max-w-md">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              UPI ID <span className="text-[10px] text-slate-400">(Optional)</span>
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. username@upi"
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => (isExisting && isEditing ? setIsEditing(false) : onBack())}
            className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 inline-flex items-center space-x-1.5"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{isExisting ? 'Update Bank Account' : 'Save Bank Account'}</span>
          </button>
        </div>
      </form>
      )}

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Bank Account"
        message={`Are you sure you want to delete ${bankName} (${accountNumber}) from ${userName}'s profile?`}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
