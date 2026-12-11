import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Star,
  CheckCircle2,
  XCircle,
  Edit,
  Trash2,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  Save,
  Flag,
  ShieldAlert,
  CornerDownRight,
  Send,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';
import { setPageMeta } from '../utils/seo';

export default function ProductReviewsPage() {
  const { activeRole } = useAuth();
  const isAdminOrSuperAdmin = ['super_admin', 'admin'].includes(activeRole);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Product Comments & Reviews',
      description: 'Moderate customer product ratings, comments, replies, and seller flags on Bazardoot.',
      keywords: 'bazardoot, comments, reviews, ratings, moderation, flagged',
    });
  }, []);

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeSection, setActiveSection] = useState('all'); // 'all' | 'flagged'
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [approvalFilter, setApprovalFilter] = useState('all'); // 'all' | 'approved' | 'pending' | 'pending_replies'
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editTitle, setEditTitle] = useState('');
  const [editComment, setEditComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Thread / Replies modal
  const [threadTarget, setThreadTarget] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // Rejection reason modal (required for any unapproval/rejection)
  const [rejectTarget, setRejectTarget] = useState(null); // { type: 'review'|'reply', item, commentId? }
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [replyDeleteTarget, setReplyDeleteTarget] = useState(null);
  const [deletingReply, setDeletingReply] = useState(false);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/reviews', {
        params: {
          page,
          limit: 15,
          search,
          approvalStatus: approvalFilter === 'all' ? '' : approvalFilter,
          flaggedOnly: isAdminOrSuperAdmin && activeSection === 'flagged' ? 'true' : undefined,
        },
      });
      const list = res.data?.data || [];
      setReviews(list);
      if (typeof res.data?.flaggedCount === 'number') {
        setFlaggedCount(res.data.flaggedCount);
      }
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
      // Keep threadTarget in sync if open
      setThreadTarget((prev) => (prev ? list.find((r) => r._id === prev._id) || prev : null));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load comments.');
    } finally {
      setLoading(false);
    }
  }, [page, search, approvalFilter, activeSection, isAdminOrSuperAdmin]);

  useEffect(() => {
    if (!isAdminOrSuperAdmin && activeSection === 'flagged') {
      setActiveSection('all');
    }
  }, [isAdminOrSuperAdmin, activeSection]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleToggleApproval = async (item) => {
    const nextApproved = !item.isApproved;
    if (!nextApproved) {
      setRejectTarget({ type: 'review', item });
      setRejectReason('');
      return;
    }
    try {
      await apiClient.patch(`/api/reviews/${item._id}/approval`, { isApproved: true });
      toast.success('Comment approved.');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update comment approval.');
    }
  };

  const handleDismissFlag = async (item) => {
    try {
      await apiClient.patch(`/api/reviews/${item._id}/unflag`);
      toast.success('Seller flag dismissed.');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to dismiss flag.');
    }
  };

  const handlePostReply = async (e) => {
    e.preventDefault();
    if (!threadTarget) return;
    if (!replyText.trim()) {
      toast.warning('Please enter a reply.');
      return;
    }
    setSubmittingReply(true);
    try {
      const res = await apiClient.post(`/api/reviews/${threadTarget._id}/replies`, {
        comment: replyText.trim(),
      });
      toast.success(res.data?.message || 'Reply posted.');
      setReplyText('');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post reply.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleToggleReplyApproval = async (commentId, reply) => {
    const nextApproved = !reply.isApproved;
    if (!nextApproved) {
      setRejectTarget({ type: 'reply', item: reply, commentId });
      setRejectReason('');
      return;
    }
    try {
      await apiClient.patch(`/api/reviews/${commentId}/replies/${reply._id}/approval`, {
        isApproved: true,
      });
      toast.success('Reply approved.');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update reply approval.');
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setRejecting(true);
    try {
      if (rejectTarget.type === 'review') {
        await apiClient.patch(`/api/reviews/${rejectTarget.item._id}/approval`, {
          isApproved: false,
          reason: rejectReason.trim(),
        });
        toast.success('Comment rejected and author notified.');
      } else {
        await apiClient.patch(`/api/reviews/${rejectTarget.commentId}/replies/${rejectTarget.item._id}/approval`, {
          isApproved: false,
          reason: rejectReason.trim(),
        });
        toast.success('Reply rejected and author notified.');
      }
      setRejectTarget(null);
      setRejectReason('');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject.');
    } finally {
      setRejecting(false);
    }
  };

  const handleDeleteReplyConfirm = async () => {
    if (!replyDeleteTarget) return;
    setDeletingReply(true);
    try {
      await apiClient.delete(
        `/api/reviews/${replyDeleteTarget.commentId}/replies/${replyDeleteTarget.replyId}`
      );
      toast.success('Reply deleted successfully.');
      setReplyDeleteTarget(null);
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete reply.');
    } finally {
      setDeletingReply(false);
    }
  };

  const openEditModal = (item) => {
    setEditTarget(item);
    setEditRating(item.rating || 5);
    setEditTitle(item.title || '');
    setEditComment(item.comment || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editComment.trim()) {
      toast.warning('Comment cannot be empty.');
      return;
    }
    setSavingEdit(true);
    try {
      await apiClient.put(`/api/reviews/${editTarget._id}`, {
        rating: Number(editRating),
        title: editTitle.trim(),
        comment: editComment.trim(),
      });
      toast.success('Comment updated successfully.');
      setEditTarget(null);
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update comment.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/reviews/${deleteTarget._id}`);
      toast.success('Comment deleted successfully.');
      setDeleteTarget(null);
      if (threadTarget?._id === deleteTarget._id) {
        setThreadTarget(null);
      }
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete comment.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Admin / Super Admin Section Switcher: All Comments vs Flagged by Sellers */}
      {isAdminOrSuperAdmin && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => {
              setActiveSection('all');
              setPage(1);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeSection === 'all'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>All Comments</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('flagged');
              setPage(1);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeSection === 'flagged'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Flagged by Sellers</span>
            {flaggedCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  activeSection === 'flagged'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                }`}
              >
                {flaggedCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search comments, product, customer..."
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved Comments</option>
            <option value="pending">Unapproved Comments</option>
            <option value="pending_replies">Pending Seller Replies</option>
          </select>
        </div>
      </div>

      {/* Data Table Card */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Comment & Product</th>
                <th className="py-3 px-4 hidden md:table-cell">Customer</th>
                <th className="py-3 px-4 hidden sm:table-cell">Rating</th>
                <th className="py-3 px-4 hidden md:table-cell">Status</th>
                <th className="py-3 px-3 w-12 md:w-20 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
                    Loading comments...
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    {activeSection === 'flagged'
                      ? 'No comments flagged by sellers.'
                      : 'No comments found.'}
                  </td>
                </tr>
              ) : (
                reviews.map((item) => {
                  const replies = Array.isArray(item.replies) ? item.replies : [];
                  const pendingRepliesCount = replies.filter((r) => !r.isApproved).length;

                  const rowActions = [
                    {
                      label: 'Reply & Replies',
                      icon: CornerDownRight,
                      iconClass: 'text-sky-500',
                      onClick: () => setThreadTarget(item),
                    },
                    {
                      label: item.isApproved ? 'Unapprove' : 'Approve',
                      icon: item.isApproved ? XCircle : CheckCircle2,
                      iconClass: item.isApproved ? 'text-amber-500' : 'text-emerald-500',
                      onClick: () => handleToggleApproval(item),
                    },
                    ...(isAdminOrSuperAdmin && item.isFlagged
                      ? [
                          {
                            label: 'Dismiss Flag',
                            icon: Flag,
                            iconClass: 'text-slate-500',
                            onClick: () => handleDismissFlag(item),
                          },
                        ]
                      : []),
                    {
                      label: 'Edit',
                      icon: Edit,
                      onClick: () => openEditModal(item),
                    },
                    {
                      label: 'Delete',
                      icon: Trash2,
                      danger: true,
                      onClick: () => setDeleteTarget(item),
                    },
                  ];

                  return (
                    <tr
                      key={item._id}
                      onClick={() => setThreadTarget(item)}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 max-w-md">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {item.productId?.name || 'Deleted Product'}
                          </p>
                          {item.isFlagged && (
                            <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                              <ShieldAlert className="w-2.5 h-2.5" />
                              <span>Flagged</span>
                            </span>
                          )}
                          {replies.length > 0 && (
                            <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                              <span>
                                {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
                                {pendingRepliesCount > 0 ? ` (${pendingRepliesCount} pending)` : ''}
                              </span>
                            </span>
                          )}
                        </div>
                        {item.title && (
                          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                            {item.title}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.comment}
                        </p>
                        {item.isFlagged && (
                          <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 truncate">
                            Flagged by {item.flaggedBy?.storeName || item.flaggedBy?.name || 'Seller'}
                            {item.flagReason ? `: ${item.flagReason}` : ''}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1 md:hidden">
                          <span className="inline-flex items-center text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            <Star className="w-3 h-3 fill-current mr-0.5" />
                            {item.rating}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              item.isApproved
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            }`}
                          >
                            {item.isApproved ? 'Approved' : 'Unapproved'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.userId?.name || item.userName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell">
                        <div className="inline-flex items-center space-x-0.5 text-amber-500">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${s <= item.rating ? 'fill-current' : 'opacity-25'}`}
                            />
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            item.isApproved
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                          }`}
                        >
                          {item.isApproved ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{item.isApproved ? 'Approved' : 'Unapproved'}</span>
                        </span>
                      </td>

                      <td
                        className="py-3 px-3 w-12 md:w-20 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionsMenu actions={rowActions} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{reviews.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> comments
          </span>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Comment Thread & Replies Modal */}
      {threadTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {threadTarget.productId?.name || 'Product Comment'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    By {threadTarget.userId?.name || threadTarget.userName} •{' '}
                    {new Date(threadTarget.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setThreadTarget(null);
                    setReplyText('');
                  }}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {threadTarget.isFlagged && (
                  <div className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/20 flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center space-x-1.5">
                        <ShieldAlert className="w-4 h-4" />
                        <span>
                          Flagged by {threadTarget.flaggedBy?.storeName || threadTarget.flaggedBy?.name || 'Seller'}
                        </span>
                      </p>
                      {threadTarget.flagReason && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          Reason: {threadTarget.flagReason}
                        </p>
                      )}
                    </div>
                    {isAdminOrSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDismissFlag(threadTarget)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/40"
                      >
                        Dismiss Flag
                      </button>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold">
                      <span>{threadTarget.rating}</span>
                      <Star className="w-2.5 h-2.5 fill-current" />
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleApproval(threadTarget)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        threadTarget.isApproved
                          ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {threadTarget.isApproved ? 'Approved (Click to Unapprove)' : 'Pending (Click to Approve)'}
                    </button>
                  </div>
                  {threadTarget.title && (
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{threadTarget.title}</h4>
                  )}
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {threadTarget.comment}
                  </p>
                </div>

                {/* Replies List */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Replies ({Array.isArray(threadTarget.replies) ? threadTarget.replies.length : 0})
                  </h4>

                  {!threadTarget.replies || threadTarget.replies.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No replies yet.</p>
                  ) : (
                    threadTarget.replies.map((reply) => (
                      <div
                        key={reply._id}
                        className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                              {reply.roleLabel || reply.role}
                            </span>
                            {reply.userId?.name && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                ({reply.userId.name})
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                reply.isApproved
                                  ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {reply.isApproved ? 'Approved' : 'Pending Approval'}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(reply.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleReplyApproval(threadTarget._id, reply)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                            >
                              {reply.isApproved ? 'Unapprove' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setReplyDeleteTarget({
                                  commentId: threadTarget._id,
                                  replyId: reply._id,
                                  label: reply.comment?.slice(0, 40) || 'Reply',
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {reply.comment}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Post Reply Form */}
                <form onSubmit={handlePostReply} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Post a Reply
                  </label>
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply... (Only your role label will be shown on the product page)"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingReply}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{submittingReply ? 'Posting...' : 'Post Reply'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Edit Comment Modal */}
      {editTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSaveEdit}
              className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Edit Comment</h3>
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Rating
                </label>
                <div className="flex items-center space-x-1.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setEditRating(s)}
                      className={`p-1.5 rounded-lg ${
                        s <= editRating ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      <Star className="w-5 h-5 fill-current" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Title (Optional)
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Comment *
                </label>
                <textarea
                  rows={3}
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  required
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Delete Comment Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Comment"
        message="Are you sure you want to permanently delete this customer comment?"
        itemName={deleteTarget?.comment || ''}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Delete Reply Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(replyDeleteTarget)}
        title="Delete Reply"
        message="Are you sure you want to permanently delete this reply?"
        itemName={replyDeleteTarget?.label || ''}
        loading={deletingReply}
        onConfirm={handleDeleteReplyConfirm}
        onClose={() => setReplyDeleteTarget(null)}
      />

      {/* Rejection Reason Modal (required) */}
      {rejectTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {rejectTarget.type === 'reply' ? 'Reject Reply' : 'Reject Comment'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    A rejection reason is required and will be sent to the author.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { if (!rejecting) { setRejectTarget(null); setRejectReason(''); } }}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Rejection Reason (Required)
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Explain why this is being rejected..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
                />
                {!rejectReason.trim() && (
                  <p className="text-[11px] text-rose-500">Reason is required.</p>
                )}
              </div>
              <div className="flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => { setRejectTarget(null); setRejectReason(''); }}
                  disabled={rejecting}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRejectConfirm}
                  disabled={rejecting || !rejectReason.trim()}
                  className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{rejecting ? 'Rejecting...' : 'Reject & Notify'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
