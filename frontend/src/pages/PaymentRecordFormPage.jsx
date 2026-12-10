import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Edit,
  Trash2,
  RefreshCw,
  Save,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Banknote,
  Info,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import {
  PURPOSE_OPTIONS,
  PURPOSE_META,
  CHANNEL_OPTIONS,
} from './AdminPaymentRecordsPage';

const pad2 = (n) => String(n).padStart(2, '0');

function toDateTimeLocal(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`;
}

const inputClass =
  'w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 disabled:opacity-70 disabled:cursor-not-allowed';
const labelClass =
  'block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5';

export default function PaymentRecordFormPage({ recordId, initialMode = 'view', onBack }) {
  const isEdit = Boolean(recordId && recordId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialMode === 'edit');

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [record, setRecord] = useState(null);

  const [direction, setDirection] = useState('credit');
  const [settlement, setSettlement] = useState('external');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(toDateTimeLocal());
  const [channel, setChannel] = useState('upi');
  const [purpose, setPurpose] = useState('manual');
  const [orderNumber, setOrderNumber] = useState('');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userMobile, setUserMobile] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    setIsEditing(!isEdit || initialMode === 'edit');
  }, [isEdit, initialMode]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isEdit) return;
      setLoading(true);
      try {
        const res = await apiClient.get(`/api/payment-records/${recordId}`);
        if (!active) return;
        const data = res.data?.data;
        setRecord(data || null);
        if (data) {
          setDirection(data.direction || 'credit');
          setSettlement(data.settlement || 'external');
          setAmount(String(data.amount ?? ''));
          setEntryDate(toDateTimeLocal(data.entryDate));
          setChannel(data.channel || 'upi');
          setPurpose(data.purpose || 'manual');
          setOrderNumber(data.orderNumber || '');
          setUserName(data.userName || '');
          setUserEmail(data.userEmail || '');
          setUserMobile(data.userMobile || '');
          setDescription(data.description || '');
          setNote(data.note || '');
        }
      } catch (err) {
        if (active) toast.error(err.response?.data?.message || 'Failed to load payment record.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isEdit, recordId]);

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - ${!isEdit ? 'Add Payment Entry' : isEditing ? 'Edit Payment Entry' : 'Payment Entry Details'}`,
      description: 'Add or manage a manual credit/debit entry in the Bazardoot payment passbook.',
      keywords: 'bazardoot, payment record, passbook, credit, debit',
    });
  }, [isEdit, isEditing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.warning('Enter a valid amount greater than zero.');
      return;
    }
    if (!entryDate) {
      toast.warning('Select the entry date and time.');
      return;
    }

    const payload = {
      direction,
      settlement,
      amount: numericAmount,
      entryDate: new Date(entryDate).toISOString(),
      channel,
      purpose,
      orderNumber: orderNumber.trim(),
      userName: userName.trim(),
      userEmail: userEmail.trim(),
      userMobile: userMobile.trim(),
      description: description.trim(),
      note: note.trim(),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await apiClient.put(`/api/payment-records/${recordId}`, payload);
        toast.success('Payment record updated.');
      } else {
        await apiClient.post('/api/payment-records', payload);
        toast.success('Payment entry added to the passbook.');
      }
      onBack?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save payment record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/payment-records/${recordId}`);
      toast.success('Payment record deleted.');
      setDeleteModalOpen(false);
      onBack?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete payment record.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading payment record...</span>
      </div>
    );
  }

  const isCredit = direction === 'credit';
  const purposeMeta = PURPOSE_META[purpose] || PURPOSE_META.other;
  const title = !isEdit
    ? 'Add Payment Entry'
    : isEditing
      ? 'Edit Payment Entry'
      : 'Payment Entry Details';

  return (
    <div className="space-y-5 max-w-4xl w-full min-w-0">
      {/* Top bar */}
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
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isCredit
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              }`}
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {!isEdit
                  ? 'Manual passbook entry'
                  : `${isCredit ? 'Credit (Cr)' : 'Debit (Dr)'} • ${purposeMeta.label}`}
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
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
              >
                <Edit className="w-4 h-4" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5"
      >
        {/* Direction + settlement */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className={labelClass}>Entry Type</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isEditing}
                onClick={() => setDirection('credit')}
                className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-70 ${
                  isCredit
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>Credit (Cr)</span>
              </button>
              <button
                type="button"
                disabled={!isEditing}
                onClick={() => setDirection('debit')}
                className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-70 ${
                  !isCredit
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Debit (Dr)</span>
              </button>
            </div>
          </div>

          <div>
            <span className={labelClass}>Settlement</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isEditing}
                onClick={() => setSettlement('external')}
                className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-70 ${
                  settlement === 'external'
                    ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>External</span>
              </button>
              <button
                type="button"
                disabled={!isEditing}
                onClick={() => setSettlement('wallet')}
                className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-70 ${
                  settlement === 'wallet'
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Wallet</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-start space-x-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
          <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-snug">
            {settlement === 'wallet'
              ? 'Wallet settlement means the money stayed inside the system (moved to/from a customer wallet) and is excluded from cash in/out totals.'
              : 'External settlement means real money moved through a bank, gateway or cash.'}
          </p>
        </div>

        {/* Amount + date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="pr-amount">
              Amount (₹)
            </label>
            <input
              id="pr-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              disabled={!isEditing}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 500"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="pr-date">
              Entry Date &amp; Time
            </label>
            <input
              id="pr-date"
              type="datetime-local"
              value={entryDate}
              disabled={!isEditing}
              onChange={(e) => setEntryDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Channel + purpose */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="pr-channel">
              Channel / Mode
            </label>
            <select
              id="pr-channel"
              value={channel}
              disabled={!isEditing}
              onChange={(e) => setChannel(e.target.value)}
              className={inputClass}
            >
              {CHANNEL_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="pr-purpose">
              Purpose
            </label>
            <select
              id="pr-purpose"
              value={purpose}
              disabled={!isEditing}
              onChange={(e) => setPurpose(e.target.value)}
              className={inputClass}
            >
              {PURPOSE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Reference + customer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="pr-order">
              Order Number (optional)
            </label>
            <input
              id="pr-order"
              type="text"
              value={orderNumber}
              disabled={!isEditing}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. BD-260101-1234"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="pr-customer">
              Customer Name (optional)
            </label>
            <input
              id="pr-customer"
              type="text"
              value={userName}
              disabled={!isEditing}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Customer name"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="pr-email">
              Customer Email (optional)
            </label>
            <input
              id="pr-email"
              type="email"
              value={userEmail}
              disabled={!isEditing}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="customer@example.com"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="pr-mobile">
              Customer Mobile (optional)
            </label>
            <input
              id="pr-mobile"
              type="tel"
              value={userMobile}
              disabled={!isEditing}
              onChange={(e) => setUserMobile(e.target.value)}
              placeholder="10-digit mobile number"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="pr-description">
            Description
          </label>
          <input
            id="pr-description"
            type="text"
            value={description}
            disabled={!isEditing}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description shown in the passbook"
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="pr-note">
            Internal Note (optional)
          </label>
          <textarea
            id="pr-note"
            rows={2}
            value={note}
            disabled={!isEditing}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reference / UTR / remarks"
            className={inputClass}
          />
        </div>

        {isEditing && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => (isEdit ? setIsEditing(false) : onBack?.())}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Entry'}</span>
            </button>
          </div>
        )}

        {!isEditing && record && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-right">
            Source: {record.source} • Created {new Date(record.createdAt).toLocaleString('en-IN')}
          </p>
        )}
      </form>

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Payment Record?"
        message="This passbook entry will be permanently removed. The underlying order or wallet transaction is not affected."
        itemName={
          record
            ? `${isCredit ? 'Cr' : 'Dr'} ₹${Number(record.amount || 0).toLocaleString('en-IN')}`
            : ''
        }
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}
