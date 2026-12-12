import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Package,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Power,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import ConfirmApprovalModal from '../components/ConfirmApprovalModal';
import RowActionsMenu from '../components/RowActionsMenu';
import { setPageMeta } from '../utils/seo';

const APPROVER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'];

export default function ProductsPage({ onOpenForm, pendingOnly = false }) {
  const { activeRole } = useAuth();
  const canApprove = APPROVER_ROLES.includes(activeRole);
  // Support agents can browse the catalog read-only.
  const isReadOnly = activeRole === 'customer_support_agent';

  useEffect(() => {
    setPageMeta({
      title: pendingOnly ? 'Bazardoot - Pending Product Requests' : 'Bazardoot - Products',
      description: pendingOnly
        ? 'Review and approve pending seller product requests on Bazardoot.'
        : 'Manage catalog products, pricing, GST, offers, and approvals on Bazardoot.',
      keywords: pendingOnly
        ? 'bazardoot, pending products, product approval, seller requests'
        : 'bazardoot, products, catalog, approval, seller inventory',
    });
  }, [pendingOnly]);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState(pendingOnly ? 'pending' : 'all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [approvalTarget, setApprovalTarget] = useState(null);
  const [approving, setApproving] = useState(false);

  const [appealTarget, setAppealTarget] = useState(null);
  const [appealReason, setAppealReason] = useState('');
  const [appealing, setAppealing] = useState(false);

  const effectiveApprovalFilter = pendingOnly ? 'pending' : approvalFilter;

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/products', {
        params: {
          page,
          limit: 15,
          search,
          approvalStatus: effectiveApprovalFilter === 'all' ? '' : effectiveApprovalFilter,
        },
      });
      setProducts(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [page, search, effectiveApprovalFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleApprovalFilterChange = (e) => {
    setApprovalFilter(e.target.value);
    setPage(1);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/products/${deleteTarget._id}`);
      toast.success(`Product "${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (item) => {
    const nextActive = !item.isActive;
    try {
      await apiClient.patch(`/api/products/${item._id}/status`, { isActive: nextActive });
      toast.success(
        nextActive
          ? `Product "${item.name}" activated.`
          : `Product "${item.name}" deactivated.`
      );
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update product status.');
    }
  };

  const handleApprovalConfirm = async (note) => {
    if (!approvalTarget) return;
    setApproving(true);
    const nextApproved = Boolean(approvalTarget.nextApproved);
    const targetItem = approvalTarget.item || approvalTarget;
    try {
      await apiClient.patch(`/api/products/${targetItem._id}/approval`, {
        isApproved: nextApproved,
        approvalNote: note,
      });
      toast.success(
        nextApproved
          ? `Product "${targetItem.name}" approved.`
          : `Product "${targetItem.name}" rejected.`
      );
      setApprovalTarget(null);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update product approval.');
    } finally {
      setApproving(false);
    }
  };

  const handleAppealConfirm = async () => {
    if (!appealTarget || !appealReason.trim()) return;
    setAppealing(true);
    try {
      await apiClient.post(`/api/products/${appealTarget._id}/appeal`, {
        appealReason: appealReason.trim(),
      });
      toast.success('Appeal submitted. Product sent for approval again.');
      setAppealTarget(null);
      setAppealReason('');
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit appeal.');
    } finally {
      setAppealing(false);
    }
  };

  const getMediaThumbUrl = (coverImage) => {
    if (!coverImage) return '';
    if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('/')) {
      return coverImage;
    }
    return `/api/media/${coverImage}/file?role=${encodeURIComponent(activeRole || '')}`;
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
              onChange={handleSearchChange}
              placeholder={pendingOnly ? 'Search pending requests...' : 'Search products, SKU, brand, seller...'}
              className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>

          {!pendingOnly && (
            <select
              value={approvalFilter}
              onChange={handleApprovalFilterChange}
              className="bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
            >
              <option value="all">All Approval Status</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending Approval</option>
              <option value="rejected">Rejected</option>
            </select>
          )}
        </div>

        {!pendingOnly && !isReadOnly && (
          <button
            type="button"
            onClick={() => onOpenForm('new', 'add')}
            className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Product</span>
          </button>
        )}
      </div>

      {/* Data Table Card */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4 hidden md:table-cell md:w-[20%] lg:w-[18%]">Seller & Region</th>
                <th className="py-3 px-4 hidden lg:table-cell lg:w-[18%]">Category & GST</th>
                <th className="py-3 px-4 hidden sm:table-cell sm:w-[28%] md:w-[16%] lg:w-[14%]">Price & Stock</th>
                <th className="py-3 px-4 hidden md:table-cell md:w-[18%] lg:w-[14%]">Approval</th>
                <th className="py-3 px-2 sm:px-3 w-12 md:w-20 text-right">
                  <span className="hidden md:inline">Actions</span>
                  <span className="md:hidden sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    {pendingOnly ? 'No pending product requests.' : 'No products found.'}
                  </td>
                </tr>
              ) : (
                products.map((item) => {
                  const thumb = getMediaThumbUrl(item.coverImage);
                  const approvalStatus = item.approvalStatus || (item.isApproved ? 'approved' : 'pending');
                  const isRejected = approvalStatus === 'rejected';
                  const isApprovedStatus = approvalStatus === 'approved';
                  const sellerLabel =
                    item.sellerId?.sellerStoreAddress?.businessName ||
                    item.sellerName ||
                    item.sellerId?.name ||
                    '—';
                  const regionLabel = [
                    item.sellerDistrict || item.sellerId?.sellerStoreAddress?.district,
                    item.sellerState || item.sellerId?.sellerStoreAddress?.state,
                  ]
                    .filter(Boolean)
                    .join(', ');

                  const rowActions = [
                    {
                      label: 'View',
                      icon: Eye,
                      onClick: () => onOpenForm(item._id, 'view'),
                    },
                  ];

                  if (!isReadOnly) {
                    rowActions.push(
                      {
                        label: 'Edit',
                        icon: Edit,
                        onClick: () => onOpenForm(item._id, 'edit'),
                      },
                      {
                        label: item.isActive ? 'Deactivate' : 'Activate',
                        icon: Power,
                        iconClass: item.isActive ? 'text-amber-500' : 'text-emerald-500',
                        onClick: () => handleToggleActive(item),
                      }
                    );
                  }

                  if (canApprove && !isReadOnly) {
                    if (approvalStatus !== 'approved') {
                      rowActions.push({
                        label: 'Approve',
                        icon: CheckCircle2,
                        iconClass: 'text-emerald-500',
                        onClick: () => setApprovalTarget({ item, nextApproved: true }),
                      });
                    }
                    if (approvalStatus !== 'rejected') {
                      rowActions.push({
                        label: 'Reject',
                        icon: XCircle,
                        iconClass: 'text-rose-500',
                        onClick: () => setApprovalTarget({ item, nextApproved: false }),
                      });
                    }
                  }

                  if (activeRole === 'seller' && isRejected) {
                    rowActions.push({
                      label: 'Request Appeal',
                      icon: RefreshCw,
                      iconClass: 'text-sky-500',
                      onClick: () => { setAppealTarget(item); setAppealReason(''); },
                    });
                  }

                  if (!isReadOnly) {
                    rowActions.push({
                      label: 'Delete',
                      icon: Trash2,
                      danger: true,
                      onClick: () => setDeleteTarget(item),
                    });
                  }

                  return (
                    <tr
                      key={item._id}
                      onClick={() => onOpenForm(item._id, 'view')}
                      className="even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 cursor-pointer transition-colors"
                    >
                      {/* Primary Cell */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3 min-w-0">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{item.name}</span>
                              {item.isQuickProduct && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-bold shrink-0">
                                  Quick
                                </span>
                              )}
                              {item.hasVariants && item.variants?.length > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 text-[10px] font-bold shrink-0">
                                  {item.variants.length} variants
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {item.sku ? `SKU: ${item.sku}` : item.brand || 'No SKU'}
                              {item.offerId?.name ? ` • ${item.offerId.name}` : ''}
                            </p>
                            {/* Mobile-only compact metadata */}
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 md:hidden">
                              <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                                ₹{item.sellingPrice}
                              </span>
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                                  isApprovedStatus
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                    : isRejected
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                                }`}
                              >
                                {isApprovedStatus ? 'Approved' : isRejected ? 'Rejected' : 'Pending'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Seller & Region */}
                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {sellerLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          {regionLabel || '—'}
                        </p>
                      </td>

                      {/* Category & GST */}
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                          {item.categoryId?.name || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.gstSlab?.label || `GST ${item.gstRate || 0}%`}
                          {item.hsnCode ? ` • HSN ${item.hsnCode}` : ''}
                        </p>
                      </td>

                      {/* Price & Stock */}
                      <td className="py-3 px-4 hidden sm:table-cell">
                        <div className="flex items-baseline space-x-1.5">
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹{item.sellingPrice}
                          </span>
                          {item.mrp > item.sellingPrice && (
                            <span className="text-[11px] line-through text-slate-400">
                              ₹{item.mrp}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Stock: {item.stockQuantity} {item.unitId?.symbol || item.unitId?.unitName || ''}
                        </p>
                      </td>

                      {/* Approval & Status */}
                      <td className="py-3 px-4 hidden md:table-cell">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isApprovedStatus
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                : isRejected
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            }`}
                            title={isRejected ? (item.rejectionReason || 'Rejected') : ''}
                          >
                            {isApprovedStatus ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            <span>{isApprovedStatus ? 'Approved' : isRejected ? 'Rejected' : 'Pending'}</span>
                          </span>
                          {isRejected && item.rejectionReason && (
                            <p className="text-[10px] text-rose-600 dark:text-rose-400 max-w-[180px] line-clamp-2" title={item.rejectionReason}>
                              Reason: {item.rejectionReason}
                            </p>
                          )}
                          {isRejected && item.appealReason && (
                            <p className="text-[10px] text-sky-600 dark:text-sky-400 max-w-[180px] line-clamp-2" title={item.appealReason}>
                              Appeal: {item.appealReason}
                            </p>
                          )}
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.isActive
                                ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {item.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-2 sm:px-3 text-right"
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
            Showing <strong className="text-slate-800 dark:text-slate-200">{products.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> products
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

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Product"
        message="Are you sure you want to permanently delete this product? This action cannot be undone."
        itemName={deleteTarget?.name || ''}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Approve / Reject Confirmation Modal */}
      <ConfirmApprovalModal
        isOpen={Boolean(approvalTarget)}
        productName={(approvalTarget?.item || approvalTarget)?.name || ''}
        nextApproved={approvalTarget ? Boolean(approvalTarget.nextApproved) : true}
        loading={approving}
        onConfirm={handleApprovalConfirm}
        onClose={() => setApprovalTarget(null)}
      />

      {/* Seller Appeal Modal */}
      {appealTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Request Appeal</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Submit a justification to resubmit this rejected product for approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { if (!appealing) { setAppealTarget(null); setAppealReason(''); } }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {appealTarget.rejectionReason && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1">Rejection Reason</p>
                <p className="text-xs text-rose-700 dark:text-rose-300 whitespace-pre-wrap">{appealTarget.rejectionReason}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Appeal Justification (Required)
              </label>
              <textarea
                rows={3}
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Explain what you fixed or why this should be reconsidered..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
              />
              {!appealReason.trim() && <p className="text-[11px] text-rose-500">Justification is required.</p>}
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => { setAppealTarget(null); setAppealReason(''); }}
                disabled={appealing}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAppealConfirm}
                disabled={appealing || !appealReason.trim()}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${appealing ? 'animate-spin' : ''}`} />
                <span>{appealing ? 'Submitting...' : 'Submit Appeal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
