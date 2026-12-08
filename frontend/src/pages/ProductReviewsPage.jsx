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
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';
import { setPageMeta } from '../utils/seo';

export default function ProductReviewsPage() {
  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Product Comments & Reviews',
      description: 'Moderate customer product ratings and comments on Bazardoot.',
      keywords: 'bazardoot, comments, reviews, ratings, moderation',
    });
  }, []);

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('all'); // 'all' | 'approved' | 'pending'
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editTitle, setEditTitle] = useState('');
  const [editComment, setEditComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/reviews', {
        params: {
          page,
          limit: 15,
          search,
          approvalStatus: approvalFilter === 'all' ? '' : approvalFilter,
        },
      });
      setReviews(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load comments.');
    } finally {
      setLoading(false);
    }
  }, [page, search, approvalFilter]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleToggleApproval = async (item) => {
    const nextApproved = !item.isApproved;
    try {
      await apiClient.patch(`/api/reviews/${item._id}/approval`, { isApproved: nextApproved });
      toast.success(nextApproved ? 'Comment approved.' : 'Comment unapproved.');
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update comment approval.');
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
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete comment.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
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
            <option value="all">All Comments</option>
            <option value="approved">Approved</option>
            <option value="pending">Unapproved</option>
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
                    No comments found.
                  </td>
                </tr>
              ) : (
                reviews.map((item) => {
                  const rowActions = [
                    {
                      label: item.isApproved ? 'Unapprove' : 'Approve',
                      icon: item.isApproved ? XCircle : CheckCircle2,
                      iconClass: item.isApproved ? 'text-amber-500' : 'text-emerald-500',
                      onClick: () => handleToggleApproval(item),
                    },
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
                      onClick={() => openEditModal(item)}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 max-w-md">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {item.productId?.name || 'Deleted Product'}
                        </p>
                        {item.title && (
                          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                            {item.title}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.comment}
                        </p>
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

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Comment"
        message="Are you sure you want to permanently delete this customer comment?"
        itemName={deleteTarget?.comment || ''}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
