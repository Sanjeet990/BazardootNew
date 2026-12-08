import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Store,
  Building2,
  Truck,
  Percent,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import RowActionsMenu from '../components/RowActionsMenu';

export const ROLE_META = {
  seller: {
    label: 'Sellers / Merchants',
    icon: Store,
    color: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
  },
  franchise: {
    label: 'Franchises',
    icon: Building2,
    color: 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400',
  },
  delivery_partner: {
    label: 'Delivery Agents (Doots)',
    icon: Truck,
    color: 'bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400',
  },
};

export function formatCommission(entry) {
  if (!entry) return '—';
  return entry.commissionType === 'percent'
    ? `${entry.amount}%`
    : `₹${Number(entry.amount || 0).toLocaleString('en-IN')}`;
}

export default function CommissionsPage({ onOpenForm }) {
  const [commissions, setCommissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCommissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/commissions', {
        params: { page, limit: 15, search },
      });
      setCommissions(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load commission configurations.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchCommissions();
  }, [fetchCommissions]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/commissions/${deleteTarget._id}`);
      toast.success(`Commission configuration for "${ROLE_META[deleteTarget.role]?.label || deleteTarget.role}" deleted.`);
      setDeleteTarget(null);
      fetchCommissions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete commission configuration.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Intro notice: this whole area is restricted to Super Admin / Admin */}
      <div className="flex items-start space-x-2.5 px-3.5 py-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/60">
        <span className="mt-0.5 inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
          <Percent className="w-3.5 h-3.5" />
        </span>
        <p className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 leading-snug">
          Set the default platform commission for each partner type. Values are used as the
          configuration baseline for sellers, franchises and delivery agents (doots).
        </p>
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search partner role, description..."
            className="w-full bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={fetchCommissions}
            disabled={loading}
            title="Refresh"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenForm('new')}
            className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Commission</span>
          </button>
        </div>
      </div>

      {/* Data Table Card */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex-1 overflow-x-hidden">
          <table className="table-fixed w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-3 w-[50%] md:w-[32%]">Partner Type</th>
                <th className="px-3 py-3 w-[26%] md:w-[24%]">Commission</th>
                <th className="hidden md:table-cell px-3 py-3 w-[24%]">Status</th>
                <th className="px-2 sm:px-3 py-3 w-[16%] md:w-[10%] text-right">
                  <span className="hidden sm:inline">Actions</span>
                  <span className="sm:hidden sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-3 py-12 text-center text-slate-400">
                    <div className="inline-flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Loading commission configurations...</span>
                    </div>
                  </td>
                </tr>
              ) : commissions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-12 text-center text-slate-400">
                    No commission configurations found.
                  </td>
                </tr>
              ) : (
                commissions.map((entry) => {
                  const meta = ROLE_META[entry.role] || {
                    label: entry.role,
                    icon: Store,
                    color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
                  };
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={entry._id}
                      onClick={() => onOpenForm(entry._id, 'view')}
                      className="cursor-pointer even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <td className="px-3 py-3 min-w-0">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${meta.color}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">{meta.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {entry.description || 'No description'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 min-w-0">
                        <span className="inline-block max-w-full truncate px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                          {formatCommission(entry)}
                        </span>
                        <span className="md:hidden ml-1.5 inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                          {entry.commissionType === 'percent' ? 'Percent' : 'Flat'}
                        </span>
                      </td>

                      <td className="hidden md:table-cell px-3 py-3 min-w-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            entry.isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {entry.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-2 sm:px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActionsMenu
                          actions={[
                            {
                              label: 'View',
                              icon: Eye,
                              iconClass: 'text-slate-500',
                              onClick: () => onOpenForm(entry._id, 'view'),
                            },
                            {
                              label: 'Edit',
                              icon: Edit,
                              iconClass: 'text-sky-600 dark:text-sky-400',
                              onClick: () => onOpenForm(entry._id, 'edit'),
                            },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              onClick: () => setDeleteTarget(entry),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {commissions.length} of {pagination.total} configurations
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

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Commission Configuration"
        message={`Delete the commission configuration for "${ROLE_META[deleteTarget?.role]?.label || deleteTarget?.role}"? This cannot be undone.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
