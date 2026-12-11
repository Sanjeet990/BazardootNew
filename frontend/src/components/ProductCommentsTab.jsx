import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Star,
  MessageSquare,
  CornerDownRight,
  Flag,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  Send,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  X,
  Sparkles,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from './ConfirmDeleteModal';

const MODERATOR_ROLES = ['super_admin', 'admin', 'customer_support_manager'];
const REPLY_ROLES = ['super_admin', 'admin', 'customer_support_manager', 'seller'];
const FLAG_ADMIN_ROLES = ['super_admin', 'admin'];

const AI_COMMENT_LANGUAGES = [
  { value: 'english', label: 'English', native: 'English', lang: 'en' },
  { value: 'hindi', label: 'Hindi', native: 'हिन्दी', lang: 'hi' },
  { value: 'assamese', label: 'Assamese', native: 'অসমীয়া', lang: 'as' },
  { value: 'bangla', label: 'Bangla', native: 'বাংলা', lang: 'bn' },
];

export default function ProductCommentsTab({ productId, activeRole, currentUserId }) {
  const canModerate = MODERATOR_ROLES.includes(activeRole);
  const canReply = REPLY_ROLES.includes(activeRole);
  const isSeller = activeRole === 'seller';
  const isFlagAdmin = FLAG_ADMIN_ROLES.includes(activeRole);

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  // Inline reply state
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // Flag modal state (for seller)
  const [flagTarget, setFlagTarget] = useState(null);
  const [flagReason, setFlagReason] = useState('');
  const [submittingFlag, setSubmittingFlag] = useState(false);

  // Delete confirmation modal state (comment or reply)
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'comment' | 'reply', commentId, replyId?, label }
  const [deleting, setDeleting] = useState(false);

  // Rejection reason modal (required for any unapproval/rejection)
  const [rejectTarget, setRejectTarget] = useState(null); // { type: 'comment'|'reply', item, commentId? }
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  // Generate AI Comments modal state (Admin / Super Admin only)
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTotalCount, setAiTotalCount] = useState(5);
  const [aiPositivePercent, setAiPositivePercent] = useState(80);
  const [aiAutoApprove, setAiAutoApprove] = useState(true);
  const [aiLanguages, setAiLanguages] = useState(AI_COMMENT_LANGUAGES.map((language) => language.value));
  const [generatingAi, setGeneratingAi] = useState(false);

  const safeTotalCount = Math.max(1, Math.min(30, parseInt(aiTotalCount, 10) || 1));
  const aiPositiveCount = Math.round((safeTotalCount * aiPositivePercent) / 100);
  const aiNegativeCount = safeTotalCount - aiPositiveCount;

  const fetchComments = useCallback(async () => {
    if (!productId || productId === 'new') return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/api/reviews/product/${productId}/manage`, {
        params: {
          page,
          limit: 15,
          search,
          approvalStatus: statusFilter === 'all' ? '' : statusFilter,
        },
      });
      setComments(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load product comments.');
    } finally {
      setLoading(false);
    }
  }, [productId, page, search, statusFilter]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handlePostReply = async (commentId) => {
    if (!replyText.trim()) {
      toast.warning('Please enter a reply.');
      return;
    }
    setSubmittingReply(true);
    try {
      const res = await apiClient.post(`/api/reviews/${commentId}/replies`, {
        comment: replyText.trim(),
      });
      toast.success(res.data?.message || 'Reply submitted.');
      setReplyingToId(null);
      setReplyText('');
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post reply.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleToggleCommentApproval = async (item) => {
    const nextApproved = !item.isApproved;
    if (!nextApproved) {
      setRejectTarget({ type: 'comment', item });
      setRejectReason('');
      return;
    }
    try {
      await apiClient.patch(`/api/reviews/${item._id}/approval`, { isApproved: true });
      toast.success('Comment approved.');
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update comment approval.');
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
      await apiClient.patch(`/api/reviews/${commentId}/replies/${reply._id}/approval`, { isApproved: true });
      toast.success('Reply approved.');
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update reply approval.');
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setRejecting(true);
    try {
      if (rejectTarget.type === 'comment') {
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
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject.');
    } finally {
      setRejecting(false);
    }
  };

  const handleFlagSubmit = async (e) => {
    e.preventDefault();
    if (!flagTarget) return;
    setSubmittingFlag(true);
    try {
      const res = await apiClient.patch(`/api/reviews/${flagTarget._id}/flag`, {
        reason: flagReason.trim(),
      });
      toast.success(res.data?.message || 'Comment flagged to Admin.');
      setFlagTarget(null);
      setFlagReason('');
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to flag comment.');
    } finally {
      setSubmittingFlag(false);
    }
  };

  const handleDismissFlag = async (item) => {
    try {
      await apiClient.patch(`/api/reviews/${item._id}/unflag`);
      toast.success('Flag dismissed.');
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to dismiss flag.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'reply') {
        await apiClient.delete(`/api/reviews/${deleteTarget.commentId}/replies/${deleteTarget.replyId}`);
        toast.success('Reply deleted successfully.');
      } else {
        await apiClient.delete(`/api/reviews/${deleteTarget.commentId}`);
        toast.success('Comment deleted successfully.');
      }
      setDeleteTarget(null);
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete.');
    } finally {
      setDeleting(false);
    }
  };

  const toggleAiLanguage = (value) => {
    setAiLanguages((prev) => {
      if (prev.includes(value)) {
        return prev.length === 1 ? prev : prev.filter((language) => language !== value);
      }
      return [...prev, value];
    });
  };

  const handleGenerateAiComments = async (e) => {
    e.preventDefault();
    setGeneratingAi(true);
    try {
      const res = await apiClient.post(
        `/api/reviews/product/${productId}/generate-ai`,
        {
          totalCount: safeTotalCount,
          positivePercent: aiPositivePercent,
          autoApprove: aiAutoApprove,
          languages: aiLanguages,
        },
        { timeout: 240000 } // AI generation can take longer than the shared 30s default.
      );
      toast.success(res.data?.message || 'AI comments generated successfully.');
      setAiModalOpen(false);
      setPage(1);
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate AI comments.');
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
      <div className="space-y-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                Product Comments & Reviews
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pagination.total} {pagination.total === 1 ? 'comment' : 'comments'} on this product
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isFlagAdmin && (
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-sm transition-all whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate AI Comments</span>
              </button>
            )}

            <button
              type="button"
              onClick={fetchComments}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Refresh comments"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search comments, titles, or reviewers..."
              className="w-full bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="sm:w-44 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Status</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending Approval</option>
            <option value="flagged">Flagged</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading comments...</div>
      ) : comments.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          No comments found for this product.
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((item) => {
            const replies = Array.isArray(item.replies) ? item.replies : [];
            const isReplyingHere = replyingToId === item._id;

            return (
              <div
                key={item._id}
                className={`p-4 rounded-2xl border transition-colors space-y-3 ${
                  item.isFlagged
                    ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20'
                }`}
              >
                {/* Comment Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold">
                        <span>{item.rating}</span>
                        <Star className="w-2.5 h-2.5 fill-current" />
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.userId?.name || item.userName || 'Customer'}
                      </span>
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          item.isApproved
                            ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {item.isApproved ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        <span>{item.isApproved ? 'Approved' : 'Pending Approval'}</span>
                      </span>
                      {item.isFlagged && (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                          <ShieldAlert className="w-3 h-3" />
                          <span>Flagged to Admin</span>
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    {item.title && (
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h4>
                    )}
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.comment}
                    </p>

                    {item.isFlagged && item.flagReason && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                        Flag reason: {item.flagReason}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canReply && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isReplyingHere) {
                            setReplyingToId(null);
                            setReplyText('');
                          } else {
                            setReplyingToId(item._id);
                            setReplyText('');
                          }
                        }}
                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
                      >
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>Reply</span>
                      </button>
                    )}

                    {isSeller && (
                      <button
                        type="button"
                        onClick={() => {
                          setFlagTarget(item);
                          setFlagReason(item.flagReason || '');
                        }}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          item.isFlagged
                            ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{item.isFlagged ? 'Update Flag' : 'Flag to Admin'}</span>
                      </button>
                    )}

                    {isFlagAdmin && item.isFlagged && (
                      <button
                        type="button"
                        onClick={() => handleDismissFlag(item)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Dismiss Flag</span>
                      </button>
                    )}

                    {canModerate && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleCommentApproval(item)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                        >
                          {item.isApproved ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>{item.isApproved ? 'Unapprove' : 'Approve'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'comment',
                              commentId: item._id,
                              label: item.title || item.comment?.slice(0, 40) || 'Comment',
                            })
                          }
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Reply Form */}
                {isReplyingHere && (
                  <div className="ml-4 sm:ml-6 p-3 rounded-xl border border-sky-200 dark:border-sky-900/60 bg-white dark:bg-slate-900 space-y-2">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write your reply..."
                      className="w-full bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-800 dark:text-slate-200 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isSeller
                          ? 'Seller replies require admin approval before appearing on the product page.'
                          : 'Your reply will appear on the product page with your role badge (without your name).'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(null);
                            setReplyText('');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submittingReply}
                          onClick={() => handlePostReply(item._id)}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{submittingReply ? 'Posting...' : 'Post Reply'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Existing Replies */}
                {replies.length > 0 && (
                  <div className="ml-4 sm:ml-6 space-y-2 border-l-2 border-slate-200 dark:border-slate-700 pl-3 sm:pl-4">
                    {replies.map((reply) => {
                      const canDeleteThisReply =
                        canModerate ||
                        (isSeller && String(reply.userId?._id || reply.userId) === String(currentUserId));

                      return (
                        <div
                          key={reply._id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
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
                                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                              {canModerate && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleReplyApproval(item._id, reply)}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                                >
                                  {reply.isApproved ? 'Unapprove' : 'Approve'}
                                </button>
                              )}
                              {canDeleteThisReply && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'reply',
                                      commentId: item._id,
                                      replyId: reply._id,
                                      label: reply.comment?.slice(0, 40) || 'Reply',
                                    })
                                  }
                                  className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  title="Delete reply"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {reply.comment}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Flag Comment Modal (for Seller) */}
      {flagTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Flag className="w-4 h-4 text-rose-500" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Flag Comment to Admin
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFlagTarget(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                "{flagTarget.comment}"
              </p>
              <form onSubmit={handleFlagSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Reason for flagging (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                    placeholder="e.g., Spam, abusive language, fake review, irrelevant content..."
                    className="w-full bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-800 dark:text-slate-200 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFlagTarget(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingFlag}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{submittingFlag ? 'Flagging...' : 'Flag to Admin'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'reply' ? 'Delete Reply' : 'Delete Comment'}
        message={`Are you sure you want to permanently delete this ${deleteTarget?.type || 'comment'}?`}
        itemName={deleteTarget?.label}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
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
                {!rejectReason.trim() && <p className="text-[11px] text-rose-500">Reason is required.</p>}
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

      {/* Generate AI Comments Modal (Admin / Super Admin only) */}
      {aiModalOpen &&
        isFlagAdmin &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleGenerateAiComments}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Generate AI Comments
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Creates realistic reviews with random user names
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !generatingAi && setAiModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Comment Languages
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AI_COMMENT_LANGUAGES.map((language) => (
                    <label
                      key={language.value}
                      className={`min-h-[44px] flex items-center space-x-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        aiLanguages.includes(language.value)
                          ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={aiLanguages.includes(language.value)}
                        onChange={() => toggleAiLanguage(language.value)}
                        className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                      />
                      <span className="min-w-0">
                        <span className="block">{language.label}</span>
                        <span lang={language.lang} className="block text-[11px] font-medium opacity-75 truncate">
                          {language.native}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Number of Comments (1 – 30)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={aiTotalCount}
                  onChange={(e) => setAiTotalCount(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Positive to Negative Ratio
                  </label>
                  <span className="text-[11px] font-bold text-violet-600 dark:text-violet-400">
                    {aiPositivePercent}% Positive : {100 - aiPositivePercent}% Negative
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={aiPositivePercent}
                  onChange={(e) => setAiPositivePercent(Number(e.target.value))}
                  className="w-full accent-violet-600 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '100% Pos', val: 100 },
                    { label: '80 : 20', val: 80 },
                    { label: '70 : 30', val: 70 },
                    { label: '50 : 50', val: 50 },
                    { label: '20 : 80', val: 20 },
                    { label: '100% Neg', val: 0 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setAiPositivePercent(preset.val)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        aiPositivePercent === preset.val
                          ? 'bg-violet-600 border-violet-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {aiPositiveCount} Positive (4–5★)
                  </span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {aiNegativeCount} Negative (1–2★)
                  </span>
                </div>
              </div>

              <label className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiAutoApprove}
                  onChange={(e) => setAiAutoApprove(e.target.checked)}
                  className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span className="font-semibold">Auto-approve generated comments immediately</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={() => setAiModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generatingAi}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${generatingAi ? 'animate-spin' : ''}`} />
                  <span>{generatingAi ? 'Generating...' : `Generate ${safeTotalCount} Comments`}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
