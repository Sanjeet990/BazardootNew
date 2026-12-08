import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Zap,
  Gift,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';

export default function ShippingModesPage({ onOpenForm }) {
  const [modes, setModes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [openMenuId, setOpenMenuId] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchModes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/shipping-modes', {
        params: { page, limit: 15, search },
      });
      setModes(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load shipping modes.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchModes();
  }, [fetchModes]);

  useEffect(() => {
    const closeDropdown = () => setOpenMenuId(null);
    window.addEventListener('click', closeDropdown);
    return () => window.removeEventListener('click', closeDropdown);
  }, []);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/shipping-modes/${deleteTarget._id}`);
      toast.success(`"${deleteTarget.shippingName}" deleted successfully.`);
      setDeleteTarget(null);
      fetchModes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete shipping mode.');
    } finally {
      setDeleting(false);
    }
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
            placeholder="Search shipping modes, scope..."
            className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </div>

        <button
          type="button"
          onClick={() => onOpenForm('new')}
          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Shipping Mode</span>
        </button>
      </div>

      {/* Data Table Card (Parent Height Spanning, Zero Horizontal Scroll, No Column Cut-Off) */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-3 w-[52%] md:w-[28%]">Shipping Name</th>
                <th className="px-3 py-3 w-[34%] md:w-[24%]">Timings</th>
                <th className="hidden md:table-cell px-3 py-3 md:w-[18%]">Scope</th>
                <th className="hidden md:table-cell px-3 py-3 md:w-[18%]">Pricing Tiers</th>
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
                      <span>Loading shipping modes...</span>
                    </div>
                  </td>
                </tr>
              ) : modes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-slate-400">
                    No shipping modes found.
                  </td>
                </tr>
              ) : (
                modes.map((mode) => (
                    <tr
                      key={mode._id}
                      onClick={() => onOpenForm(mode._id, 'view')}
                      className="cursor-pointer even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <td className="px-3 py-3 min-w-0">
                        <div className="flex flex-col space-y-1 min-w-0">
                          <span
                            title={mode.shippingName}
                            className="font-bold text-slate-900 dark:text-white truncate"
                          >
                            {mode.shippingName}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {mode.isInstantShipping && (
                              <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                <Zap className="w-2.5 h-2.5" />
                                <span>Instant</span>
                              </span>
                            )}
                            {mode.isFreeShipping && (
                              <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                <Gift className="w-2.5 h-2.5" />
                                <span>Free</span>
                              </span>
                            )}
                            {/* Mobile-only compact metadata badges */}
                            <span className="md:hidden inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                              {mode.scope}
                            </span>
                            <span className="md:hidden inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                              {mode.pricingRules?.length || 0} tiers
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 min-w-0">
                        <div className="flex flex-col min-w-0">
                          <span
                            title={`Dispatch: ${mode.shippingTime}`}
                            className="font-medium text-slate-800 dark:text-slate-200 truncate"
                          >
                            {mode.shippingTime}
                          </span>
                          <span
                            title={`Delivery: ${mode.deliveryTime}`}
                            className="text-[11px] text-slate-500 dark:text-slate-400 truncate"
                          >
                            {mode.deliveryTime}
                          </span>
                        </div>
                      </td>

                      <td className="hidden md:table-cell px-3 py-3 min-w-0">
                        <span
                          title={mode.scope}
                          className="inline-block max-w-full truncate px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                        >
                          {mode.scope}
                        </span>
                      </td>

                      <td className="hidden md:table-cell px-3 py-3 min-w-0">
                        <span className="text-slate-700 dark:text-slate-300 font-semibold truncate block">
                          {mode.pricingRules?.length || 0} tiers
                        </span>
                      </td>

                      <td
                        className="px-2 sm:px-3 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionsMenu
                          actions={[
                            {
                              label: 'View',
                              icon: Eye,
                              iconClass: 'text-slate-500',
                              onClick: () => onOpenForm(mode._id, 'view'),
                            },
                            {
                              label: 'Edit',
                              icon: Edit,
                              iconClass: 'text-sky-600 dark:text-sky-400',
                              onClick: () => onOpenForm(mode._id, 'edit'),
                            },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              onClick: () => setDeleteTarget(mode),
                            },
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
            Showing {modes.length} of {pagination.total} shipping modes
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
        title="Delete Shipping Mode"
        message={`Are you sure you want to delete "${deleteTarget?.shippingName}"? This will remove all its dynamic pricing tiers.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
