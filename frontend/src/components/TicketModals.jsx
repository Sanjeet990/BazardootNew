import { useState, useEffect, useRef } from 'react';
import {
  X,
  Ticket,
  Image as ImageIcon,
  Paperclip,
  Send,
  UserPlus,
  UserCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Lock,
  Search,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { triggerNotificationRefresh } from '../atoms/notificationAtom';
import { useAuth } from '../atoms/authAtom';

export const TICKET_STATUS_META = {
  open: {
    label: 'Open',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
  },
  waiting_on_user: {
    label: 'Waiting on User',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
  },
  resolved: {
    label: 'Resolved',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
  },
  closed: {
    label: 'Closed',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

export const TICKET_PRIORITY_META = {
  low: {
    label: 'Low',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
  medium: {
    label: 'Medium',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
  },
  high: {
    label: 'High',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
  },
  urgent: {
    label: 'Urgent',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
  },
};

export const TICKET_CATEGORY_OPTIONS = [
  { value: 'general', label: 'General Support' },
  { value: 'account_kyc', label: 'Account & KYC / Documents' },
  { value: 'orders_delivery', label: 'Orders & Delivery' },
  { value: 'payments_billing', label: 'Payments & Billing' },
  { value: 'jurisdiction', label: 'Jurisdiction / Service Areas' },
  { value: 'technical', label: 'Technical / App Issue' },
  { value: 'other', label: 'Other' },
];

/**
 * Authenticated Photo Thumbnail + Click-to-Preview Lightbox
 */
function ProtectedTicketPhoto({ ticketId, photo, onPreview }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ticketId || !photo?._id) return;
    let objectUrl = null;
    let cancelled = false;

    async function fetchPhoto() {
      try {
        const res = await apiClient.get(`/api/tickets/${ticketId}/photos/${photo._id}`, {
          responseType: 'blob',
        });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      } catch (_err) {
        if (!cancelled) setFailed(true);
      }
    }

    fetchPhoto();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [ticketId, photo?._id]);

  if (failed) {
    return (
      <div className="w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] text-slate-400">
        Unavailable
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => blobUrl && onPreview?.({ url: blobUrl, name: photo.originalName || photo.fileName })}
      className="w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden hover:ring-2 hover:ring-sky-500 transition-all shrink-0"
      title={photo.originalName || 'View photo'}
    >
      {blobUrl ? (
        <img
          src={blobUrl}
          alt={photo.originalName || 'Ticket attachment'}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-400">
          <ImageIcon className="w-5 h-5 animate-pulse" />
        </div>
      )}
    </button>
  );
}

/**
 * Create Support Ticket Modal (with multiple photo uploads)
 */
export function CreateTicketModal({ isOpen, onClose, onSuccess }) {
  const fileInputRef = useRef(null);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [priority, setPriority] = useState('medium');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]); // [{ file, preview }]
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSubject('');
    setCategory('general');
    setPriority('medium');
    setDescription('');
    setPhotos([]);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, [photos]);

  if (!isOpen) return null;

  const handleSelectPhotos = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    const valid = [];
    for (const file of incoming) {
      if (!allowed.includes(file.type)) {
        toast.warning(`${file.name}: Only JPG, PNG, WEBP, or GIF photos are allowed.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.warning(`${file.name}: Photo exceeds 10 MB limit.`);
        continue;
      }
      valid.push({ file, preview: URL.createObjectURL(file) });
    }

    setPhotos((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > 5) {
        toast.warning('Maximum 5 photos can be attached.');
        combined.slice(5).forEach((p) => URL.revokeObjectURL(p.preview));
        return combined.slice(0, 5);
      }
      return combined;
    });
  };

  const handleRemovePhoto = (index) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast.warning('Please enter both ticket subject and description');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('subject', subject.trim());
      formData.append('category', category);
      formData.append('priority', priority);
      formData.append('description', description.trim());
      photos.forEach((p) => formData.append('photos', p.file));

      const res = await apiClient.post('/api/tickets', formData);
      toast.success(res.data?.message || 'Support ticket created');
      triggerNotificationRefresh();
      onSuccess?.(res.data?.data?.ticket);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create support ticket');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Raise New Support Ticket
              </h3>
              <p className="text-[11px] text-slate-400">
                Describe your issue and attach screenshots or photos (up to 5)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject *
              </label>
              <input
                type="text"
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Unable to update serviceable PIN codes on Seller profile"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                >
                  {TICKET_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Detailed Description *
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the issue, steps to reproduce, order/account IDs, etc..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 leading-relaxed"
                required
              />
            </div>

            {/* Photos Upload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Attach Photos / Screenshots (Optional, up to 5)
                </label>
                <span className="text-[11px] text-slate-400">{photos.length} / 5 selected</span>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 rounded-2xl p-4 text-center cursor-pointer bg-slate-50/60 dark:bg-slate-800/30 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleSelectPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
                <ImageIcon className="w-6 h-6 mx-auto text-slate-400 mb-1" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Click to attach photos (JPG, PNG, WEBP, GIF — max 10 MB each)
                </p>
              </div>

              {photos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {photos.map((p, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 group"
                    >
                      <img src={p.preview} alt={p.file.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 text-white hover:bg-rose-600 transition-colors"
                        title="Remove photo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-md shadow-sky-600/20 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Admin / Super Admin: Assign or Reassign Ticket Modal
 */
export function AssignTicketModal({ isOpen, ticket, onClose, onSuccess }) {
  const { activeRole } = useAuth();
  const isAgent = activeRole === 'customer_support_agent';
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setNote('');
    setSelectedUserId(ticket?.assignedTo?._id || ticket?.assignedTo || '');

    let active = true;
    async function loadStaff() {
      setLoadingStaff(true);
      try {
        const res = await apiClient.get('/api/tickets/staff');
        if (active) setStaffList(res.data?.data?.staff || []);
      } catch (err) {
        if (active) toast.error(err.response?.data?.message || 'Failed to load staff list');
      } finally {
        if (active) setLoadingStaff(false);
      }
    }
    loadStaff();
    return () => {
      active = false;
    };
  }, [isOpen, ticket]);

  if (!isOpen || !ticket) return null;

  const filteredStaff = staffList.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.name?.toLowerCase().includes(q) ||
      s.email?.toLowerCase().includes(q) ||
      (s.roles || []).some((r) => r.toLowerCase().includes(q))
    );
  });

  const handleSave = async (assigneeId) => {
    if (isAgent && assigneeId && !note.trim()) {
      toast.warning('Add an escalation note for the support manager.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/tickets/${ticket._id}/assign`, {
        assignedTo: assigneeId || null,
        ...(isAgent && note.trim() ? { note: note.trim() } : {}),
      });
      toast.success(res.data?.message || 'Ticket assignment updated');
      triggerNotificationRefresh();
      onSuccess?.(res.data?.data?.ticket);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update ticket assignment');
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
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isAgent
                  ? 'Escalate Ticket to Manager'
                  : ticket.assignedTo
                    ? 'Reassign Ticket'
                    : 'Assign Ticket'}
              </h3>
              <p className="text-[11px] text-slate-400 font-mono">
                {ticket.ticketNumber} • {ticket.subject}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAgent ? 'Search support managers by name or email...' : 'Search staff by name, email, or role...'}
            className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
          {loadingStaff ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading staff accounts...</div>
          ) : filteredStaff.length > 0 ? (
            filteredStaff.map((staff) => {
              const isSelected = selectedUserId === staff._id;
              const staffRoles = (staff.roles || []).filter((r) => r !== 'customer');
              return (
                <button
                  key={staff._id}
                  type="button"
                  onClick={() => setSelectedUserId(staff._id)}
                  className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                    isSelected
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700'
                      : 'bg-slate-50/50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {staff.name}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">{staff.email}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {staffRoles.map((r) => (
                        <span
                          key={r}
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                        >
                          {r.replace(/_/g, ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                  {isSelected && <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                </button>
              );
            })
          ) : (
            <div className="py-10 text-center text-xs text-slate-400">No matching staff found.</div>
          )}
        </div>

        {isAgent && (
          <div className="space-y-1.5 shrink-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Escalation Note (internal, required)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Explain what the manager needs to handle, e.g. refund approval pending..."
              className="w-full bg-amber-50/60 dark:bg-amber-950/20 text-xs text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/70 focus:outline-none focus:border-amber-500"
            />
            <p className="text-[10px] text-slate-400">
              The note is added as an internal message in the ticket and is not visible to the customer.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <div>
            {ticket.assignedTo && !isAgent && (
              <button
                type="button"
                onClick={() => handleSave(null)}
                disabled={saving}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Unassign
              </button>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(selectedUserId)}
              disabled={saving || !selectedUserId || (isAgent && !note.trim())}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : isAgent
                  ? 'Escalate to Manager'
                  : ticket.assignedTo
                    ? 'Reassign Ticket'
                    : 'Assign Ticket'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full Ticket Detail & Conversation Modal
 * Supports comments, photos, status transitions, and Admin assign/reassign.
 */
export function TicketDetailModal({
  isOpen,
  ticketId,
  refreshKey = 0,
  currentUser,
  isAdminManager = false,
  canRequestAssign = false,
  onClose,
  onUpdated,
  onRequestAssign,
}) {
  const commentFileRef = useRef(null);
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [commentPhotos, setCommentPhotos] = useState([]);
  const [isInternal, setIsInternal] = useState(false);
  const [postingComment, setPostingComment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);

  const fetchTicketDetail = async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/api/tickets/${ticketId}`);
      setTicket(res.data?.data?.ticket || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load ticket details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !ticketId) {
      setTicket(null);
      setCommentText('');
      setCommentPhotos([]);
      setIsInternal(false);
      setPreviewPhoto(null);
      return;
    }
    fetchTicketDetail();
  }, [isOpen, ticketId, refreshKey]);

  useEffect(() => {
    return () => {
      commentPhotos.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, [commentPhotos]);

  if (!isOpen || !ticketId) return null;

  const isAssignee =
    ticket?.assignedTo &&
    String(ticket.assignedTo._id || ticket.assignedTo) === String(currentUser?._id);
  const canManageStatusAndPriority = isAdminManager || isAssignee;
  const isCreator =
    ticket?.createdBy &&
    String(ticket.createdBy._id || ticket.createdBy) === String(currentUser?._id);

  const handleSelectCommentPhotos = (fileList) => {
    const incoming = Array.from(fileList || []);
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    const valid = [];
    for (const file of incoming) {
      if (!allowed.includes(file.type)) {
        toast.warning(`${file.name}: Only JPG, PNG, WEBP, or GIF photos allowed.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.warning(`${file.name}: Photo exceeds 10 MB limit.`);
        continue;
      }
      valid.push({ file, preview: URL.createObjectURL(file) });
    }
    setCommentPhotos((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > 5) {
        toast.warning('Maximum 5 photos per comment.');
        combined.slice(5).forEach((p) => URL.revokeObjectURL(p.preview));
        return combined.slice(0, 5);
      }
      return combined;
    });
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() && commentPhotos.length === 0) {
      toast.warning('Enter a message or attach a photo to reply');
      return;
    }

    setPostingComment(true);
    try {
      const formData = new FormData();
      formData.append('message', commentText.trim());
      formData.append('isInternal', String(Boolean(canManageStatusAndPriority && !isCreator && isInternal)));
      commentPhotos.forEach((p) => formData.append('photos', p.file));

      const res = await apiClient.post(`/api/tickets/${ticket._id}/comments`, formData);
      const updated = res.data?.data?.ticket;
      setTicket(updated);
      setCommentText('');
      setCommentPhotos([]);
      setIsInternal(false);
      toast.success(res.data?.message || 'Comment posted');
      triggerNotificationRefresh();
      onUpdated?.(updated);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleStatusChange = async (newStatus, newPriority = null) => {
    if (!ticket) return;
    setUpdatingStatus(true);
    try {
      const payload = { status: newStatus };
      if (newPriority) payload.priority = newPriority;
      const res = await apiClient.patch(`/api/tickets/${ticket._id}/status`, payload);
      const updated = res.data?.data?.ticket;
      setTicket(updated);
      toast.success('Ticket status updated');
      triggerNotificationRefresh();
      onUpdated?.(updated);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const statusMeta = TICKET_STATUS_META[ticket?.status] || TICKET_STATUS_META.open;
  const priorityMeta = TICKET_PRIORITY_META[ticket?.priority] || TICKET_PRIORITY_META.medium;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {ticket?.ticketNumber || 'Loading...'}
              </span>
              {ticket && (
                <>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${priorityMeta.badgeClass}`}
                  >
                    {priorityMeta.label} Priority
                  </span>
                </>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
              {ticket?.subject || 'Loading Ticket...'}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={fetchTicketDetail}
              disabled={loading}
              title="Refresh Thread"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {loading && !ticket ? (
          <div className="py-16 text-center text-xs text-slate-400 flex-1">
            Loading ticket conversation...
          </div>
        ) : ticket ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Metadata & Status/Assign Toolbar */}
            <div className="px-5 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Raised by:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {ticket.createdBy?.name || 'User'}
                  </strong>
                </span>
                <span>
                  Assigned to:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {ticket.assignedTo?.name || 'Unassigned'}
                  </strong>
                </span>
                <span>
                  Created:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : '—'}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canManageStatusAndPriority ? (
                  <>
                    <select
                      value={ticket.status}
                      disabled={updatingStatus}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-200 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    >
                      <option value="open">Status: Open</option>
                      <option value="in_progress">Status: In Progress</option>
                      <option value="waiting_on_user">Status: Waiting on User</option>
                      <option value="resolved">Status: Resolved</option>
                      <option value="closed">Status: Closed</option>
                    </select>

                    <select
                      value={ticket.priority}
                      disabled={updatingStatus}
                      onChange={(e) => handleStatusChange(ticket.status, e.target.value)}
                      className="bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-200 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    >
                      <option value="low">Priority: Low</option>
                      <option value="medium">Priority: Medium</option>
                      <option value="high">Priority: High</option>
                      <option value="urgent">Priority: Urgent</option>
                    </select>
                  </>
                ) : (
                  isCreator && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() =>
                        handleStatusChange(
                          ticket.status === 'closed' || ticket.status === 'resolved'
                            ? 'open'
                            : 'closed'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                        ticket.status === 'closed' || ticket.status === 'resolved'
                          ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {ticket.status === 'closed' || ticket.status === 'resolved'
                        ? 'Reopen Ticket'
                        : 'Close Ticket'}
                    </button>
                  )
                )}

                {canRequestAssign && onRequestAssign && (
                  <button
                    type="button"
                    onClick={() => onRequestAssign(ticket)}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{ticket.assignedTo ? 'Reassign' : 'Assign'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Description + Conversation Thread */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              {/* Original Issue Box */}
              <div className="p-4 rounded-2xl bg-sky-50/40 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-800/50 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Initial Ticket Description
                  </span>
                  <span className="capitalize">
                    Category: {(ticket.category || 'general').replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {ticket.description}
                </p>

                {Array.isArray(ticket.photos) && ticket.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ticket.photos.map((photo) => (
                      <ProtectedTicketPhoto
                        key={photo._id}
                        ticketId={ticket._id}
                        photo={photo}
                        onPreview={setPreviewPhoto}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Comments & System Events */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Activity &amp; Comments ({(ticket.comments || []).length})
                </h4>

                {(ticket.comments || []).length > 0 ? (
                  ticket.comments.map((comment) => {
                    if (comment.isSystemEvent) {
                      return (
                        <div
                          key={comment._id}
                          className="flex items-center justify-center py-1"
                        >
                          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>
                              {comment.message} •{' '}
                              <span className="text-slate-400">
                                {comment.author?.name || 'System'} (
                                {comment.createdAt
                                  ? new Date(comment.createdAt).toLocaleString()
                                  : ''}
                                )
                              </span>
                            </span>
                          </span>
                        </div>
                      );
                    }

                    const isMine =
                      String(comment.author?._id || comment.author) ===
                      String(currentUser?._id);

                    return (
                      <div
                        key={comment._id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          comment.isInternal
                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
                            : isMine
                            ? 'bg-sky-50/50 dark:bg-sky-950/30 border-sky-200/80 dark:border-sky-800/60'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {comment.author?.name || 'User'}
                            </span>
                            {comment.authorRole && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                {comment.authorRole.replace(/_/g, ' ')}
                              </span>
                            )}
                            {comment.isInternal && (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-300">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Internal Note</span>
                              </span>
                            )}
                          </div>
                          <span className="text-slate-400">
                            {comment.createdAt
                              ? new Date(comment.createdAt).toLocaleString()
                              : ''}
                          </span>
                        </div>

                        {comment.message && (
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                            {comment.message}
                          </p>
                        )}

                        {Array.isArray(comment.photos) && comment.photos.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {comment.photos.map((photo) => (
                              <ProtectedTicketPhoto
                                key={photo._id}
                                ticketId={ticket._id}
                                photo={photo}
                                onPreview={setPreviewPhoto}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No comments or replies yet. Add a comment below.
                  </p>
                )}
              </div>
            </div>

            {/* Reply Composer */}
            <form
              onSubmit={handlePostComment}
              className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5 shrink-0"
            >
              {commentPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {commentPhotos.map((p, idx) => (
                    <div
                      key={idx}
                      className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                    >
                      <img src={p.preview} alt={p.file.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setCommentPhotos((prev) => {
                            URL.revokeObjectURL(prev[idx].preview);
                            return prev.filter((_, i) => i !== idx);
                          })
                        }
                        className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-slate-950/80 text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment or reply..."
                  className="flex-1 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
                <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                  <input
                    ref={commentFileRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleSelectCommentPhotos(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => commentFileRef.current?.click()}
                    className="min-h-[36px] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="submit"
                    disabled={postingComment}
                    className="min-h-[36px] inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{postingComment ? 'Sending...' : 'Send'}</span>
                  </button>
                </div>
              </div>

              {canManageStatusAndPriority && !isCreator && (
                <label className="inline-flex items-center space-x-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                    className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Post as Internal Staff Note (hidden from ticket creator)</span>
                </label>
              )}
            </form>
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-slate-400">
            <AlertCircle className="w-6 h-6 mx-auto mb-2 text-rose-500" />
            Unable to display ticket details.
          </div>
        )}
      </div>

      {/* Photo Lightbox */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="max-w-4xl max-h-[90vh] flex flex-col items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full text-white text-xs">
              <span className="truncate font-semibold">{previewPhoto.name}</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.name}
              className="max-h-[82vh] max-w-full rounded-2xl object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
