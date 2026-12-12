import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Tag,
  Ban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import { getRegionalScope, locationInRegionalScope } from '../utils/regionalScope';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';

export default function OffersPage({ onOpenForm }) {
  const { user, activeRole } = useAuth();
  const regionalScope = getRegionalScope(user, activeRole);
  const isRegionalManager = regionalScope.isRegionalManager;

  // Mirror of the backend manage check: SPM manages state offers in their
  // assigned state(s), DPM manages district offers in their assigned
  // district(s); seller offers listed for regional managers already target
  // in-region sellers. Global/cross-role offers stay view-only.
  const canManageOffer = (offer) =>
    !isRegionalManager ||
    (offer.scope === 'state' &&
      regionalScope.role === 'spm' &&
      locationInRegionalScope(regionalScope, offer.state, '')) ||
    (offer.scope === 'district' &&
      regionalScope.role === 'dpm' &&
      locationInRegionalScope(regionalScope, offer.state, offer.district)) ||
    offer.scope === 'seller';

  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [openMenuId, setOpenMenuId] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [invalidateTarget, setInvalidateTarget] = useState(null);
  const [invalidating, setInvalidating] = useState(false);

  const fetchOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/offers', {
        params: { page, limit: 15, search },
      });
      setOffers(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load offers.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers]);

  useEffect(() => {
    const closeDropdown = () => setOpenMenuId(null);
    window.addEventListener('click', closeDropdown);
    return () => window.removeEventListener('click', closeDropdown);
  }, []);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleInvalidateConfirm = async () => {
    if (!invalidateTarget) return;
    setInvalidating(true);
    try {
      await apiClient.put(`/api/offers/${invalidateTarget._id}`, { isActive: false });
      toast.success(`Offer "${invalidateTarget.name}" invalidated successfully.`);
      setInvalidateTarget(null);
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to invalidate offer.');
    } finally {
      setInvalidating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/offers/${deleteTarget._id}`);
      toast.success(`Offer "${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete offer.');
    } finally {
      setDeleting(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString();
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search offers, description..."
            className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </div>

        <button
          type="button"
          onClick={() => onOpenForm('new')}
          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Offer</span>
        </button>
      </div>

      {/* Data Table Card (Parent Height Spanning, Zero Horizontal Scroll, No Column Cut-Off) */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-3 w-[40%] md:w-[26%]">Offer Name</th>
                <th className="hidden md:table-cell px-3 py-3">Discount</th>
                <th className="hidden md:table-cell px-3 py-3">Validity</th>
                <th className="hidden md:table-cell px-3 py-3">Scope</th>
                <th className="px-2 sm:px-3 py-3 w-[14%] md:w-[12%] text-right">
                  <span className="hidden sm:inline">Actions</span>
                  <span className="sm:hidden sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-slate-400">
                    <div className="inline-flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Loading offers...</span>
                    </div>
                  </td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-slate-400">
                    No offers found.
                  </td>
                </tr>
              ) : (
                offers.map((offer) => (
                  <tr
                    key={offer._id}
                    onClick={() => onOpenForm(offer._id, 'view')}
                    className="cursor-pointer even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <td className="px-3 py-3 min-w-0">
                      <div className="flex flex-col space-y-1 min-w-0">
                        <span title={offer.name} className="font-bold text-slate-900 dark:text-white truncate">
                          {offer.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {offer.description || '—'}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-3 min-w-0 hidden md:table-cell">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                        {offer.discountType === 'percent' ? `${offer.discountValue}% OFF` : `₹${offer.discountValue} OFF`
                        }
                      </span>
                    </td>

                    <td className="px-3 py-3 min-w-0 hidden md:table-cell">
                      <span className="text-slate-700 dark:text-slate-300 font-semibold block truncate">
                        {formatDateTime(offer.startDate)} → {formatDateTime(offer.endDate)}
                      </span>
                    </td>

                    <td className="px-3 py-3 min-w-0 hidden md:table-cell">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold uppercase">
                        {offer.scope}
                      </span>
                    </td>

                    <td className="px-2 sm:px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowActionsMenu
                        actions={[
                          {
                            label: 'View',
                            icon: Eye,
                            iconClass: 'text-slate-500',
                            onClick: () => onOpenForm(offer._id, 'view'),
                          },
                          ...(canManageOffer(offer)
                            ? [
                                {
                                  label: 'Edit',
                                  icon: Edit,
                                  iconClass: 'text-sky-600 dark:text-sky-400',
                                  onClick: () => onOpenForm(offer._id, 'edit'),
                                },
                                {
                                  label: 'Delete',
                                  icon: Trash2,
                                  danger: true,
                                  onClick: () => setDeleteTarget(offer),
                                },
                                {
                                  label: 'Invalidate',
                                  icon: Ban,
                                  iconClass: 'text-amber-600 dark:text-amber-400',
                                  onClick: () => setInvalidateTarget(offer),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {offers.length} of {pagination.total} offers
          </span>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Offer"
        message={`Are you sure you want to delete the offer "${deleteTarget?.name}"?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />

      {/* Invalidate Offer Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(invalidateTarget)}
        title="Invalidate Offer"
        message={`Are you sure you want to invalidate the offer "${invalidateTarget?.name}"? It will immediately stop being applied.`}
        onClose={() => setInvalidateTarget(null)}
        onConfirm={handleInvalidateConfirm}
        loading={invalidating}
      />
    </div>
  );
}
