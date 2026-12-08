import { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Search,
  RefreshCw,
  Check,
  CheckCheck,
  Trash2,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Ticket,
  MessageSquare,
  UserCheck,
  Inbox,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';
import { useNotifications } from '../atoms/notificationAtom';
import { useDashboardTarget } from '../atoms/dashboardUiAtom';
import { navigateFromNotification } from '../utils/notificationNavigation';
import { TicketDetailModal } from '../components/TicketModals';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

const ITEMS_PER_PAGE = 15;

const TYPE_META = {
  ticket_created: {
    label: 'New Ticket',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
    icon: Ticket,
    iconBg: 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
  },
  ticket_assigned: {
    label: 'Assigned',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    icon: UserCheck,
    iconBg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
  },
  ticket_commented: {
    label: 'Comment',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
    icon: MessageSquare,
    iconBg: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
  },
  ticket_updated: {
    label: 'Status Update',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
    icon: Ticket,
    iconBg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
  },
  system: {
    label: 'System',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    icon: Bell,
    iconBg: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
  },
};

function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  return `${d.toLocaleDateString()} • ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function NotificationsPage({ onNavigate }) {
  const { user, activeRole, switchRole } = useAuth();
  const {
    unreadCount,
    markAsRead: syncMarkAsRead,
    markAllAsRead: syncMarkAllAsRead,
    removeNotification: syncRemoveNotification,
    fetchNotifications: syncBellNotifications,
  } = useNotifications();
  const { setDashboardTarget } = useDashboardTarget();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const [typeFilter, setTypeFilter] = useState('all');
  const [actionMenuId, setActionMenuId] = useState(null);

  const [notifToDelete, setNotifToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [fallbackTicketId, setFallbackTicketId] = useState(null);

  const fetchAllNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiClient.get('/api/notifications', {
        params: {
          page,
          limit: ITEMS_PER_PAGE,
          search: search.trim() || undefined,
          status: statusFilter,
          type: typeFilter,
        },
      });
      const data = res.data || {};
      setItems(data.notifications || []);
      setTotal(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [user, page, search, statusFilter, typeFilter]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - All Notifications',
      description: 'View, search, filter, and manage all your internal alerts and ticket notifications.',
      keywords: 'notifications, alerts, tickets, bazardoot',
    });
  }, []);

  useEffect(() => {
    fetchAllNotifications();
  }, [fetchAllNotifications]);

  // Close row dropdown when clicking outside
  useEffect(() => {
    if (!actionMenuId) return undefined;
    const handleOutside = () => setActionMenuId(null);
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, [actionMenuId]);

  if (!user) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto">
          <Bell className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Sign in to view your notifications
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Stay updated on support tickets, comments, and assignments across your account.
        </p>
        <button
          type="button"
          onClick={() => onNavigate?.('login')}
          className="inline-flex items-center px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleOpenNotification = (notif) => {
    if (!notif.isRead) {
      void syncMarkAsRead(notif._id);
      setItems((prev) =>
        prev.map((item) =>
          item._id === notif._id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
        )
      );
    }

    navigateFromNotification(notif, {
      user,
      activeRole,
      switchRole,
      setDashboardTarget,
      onNavigate,
      onOpenFallbackTicket: (tid) => setFallbackTicketId(tid),
    });
  };

  const handleMarkSingleRead = async (notif) => {
    setActionMenuId(null);
    await syncMarkAsRead(notif._id);
    setItems((prev) =>
      prev.map((item) =>
        item._id === notif._id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
      )
    );
    toast.success('Notification marked as read');
  };

  const handleMarkAll = async () => {
    await syncMarkAllAsRead();
    await fetchAllNotifications();
    toast.success('All notifications marked as read');
  };

  const handleConfirmDelete = async () => {
    if (!notifToDelete) return;
    setDeleting(true);
    try {
      await syncRemoveNotification(notifToDelete._id);
      toast.success('Notification deleted');
      setNotifToDelete(null);
      await fetchAllNotifications();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete notification');
    } finally {
      setDeleting(false);
    }
  };

  const backTarget = activeRole && activeRole !== 'customer' ? 'dashboard' : 'home';
  const backLabel = activeRole && activeRole !== 'customer' ? 'Back to Dashboard' : 'Back to Home';

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                All Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any notification to jump directly to its ticket or target view.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate?.(backTarget)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'unread', label: 'Unread Only' },
            { id: 'read', label: 'Read' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === tab.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title or message..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="all">All Types</option>
            <option value="ticket_created">New Ticket</option>
            <option value="ticket_assigned">Assigned</option>
            <option value="ticket_commented">Comment</option>
            <option value="ticket_updated">Status Update</option>
          </select>

          <button
            type="button"
            onClick={() => {
              fetchAllNotifications();
              syncBellNotifications({ page: 1, limit: 20, silent: true });
            }}
            disabled={loading}
            title="Refresh Notifications"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-end sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main List Card (Spanning Parent Container Height, Zero Horizontal Scroll) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex-1 flex flex-col">
        {loading && items.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">
            Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 px-6 text-center flex-1 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
              <Inbox className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No notifications found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {search || statusFilter !== 'all' || typeFilter !== 'all'
                ? 'Try clearing your search or filters.'
                : 'New ticket updates, comments, and assignments will appear here.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block flex-1">
              <table className="table-fixed w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-3 w-[16%]">Type</th>
                    <th className="py-3 px-3 w-[44%]">Notification</th>
                    <th className="py-3 px-3 w-[14%]">Status</th>
                    <th className="py-3 px-3 w-[18%]">Received</th>
                    <th className="py-3 px-3 w-[8%] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {items.map((notif, idx) => {
                    const meta = TYPE_META[notif.type] || TYPE_META.system;
                    const TypeIcon = meta.icon;
                    const openUpwards = items.length <= 4 || idx >= items.length - 3;

                    return (
                      <tr
                        key={notif._id}
                        onClick={() => handleOpenNotification(notif)}
                        className={`cursor-pointer transition-colors even:bg-slate-50 dark:even:bg-slate-800/50 hover:bg-sky-50/60 dark:hover:bg-sky-950/30 ${
                          !notif.isRead ? 'bg-sky-50/40 dark:bg-sky-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-3 align-middle">
                          <span
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{meta.label}</span>
                          </span>
                        </td>

                        <td className="py-3 px-3 align-middle min-w-0">
                          <div className="flex items-start space-x-2 min-w-0">
                            {!notif.isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 shrink-0 mt-1.5"
                                title="Unread"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                title={notif.title}
                                className={`truncate ${
                                  notif.isRead
                                    ? 'font-semibold text-slate-700 dark:text-slate-200'
                                    : 'font-extrabold text-slate-900 dark:text-white'
                                }`}
                              >
                                {notif.title}
                              </p>
                              <p
                                title={notif.message}
                                className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5"
                              >
                                {notif.message}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 align-middle">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              notif.isRead
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {notif.isRead ? 'Read' : 'Unread'}
                          </span>
                        </td>

                        <td className="py-3 px-3 align-middle text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {formatDateTime(notif.createdAt)}
                        </td>

                        <td
                          className="py-3 px-3 align-middle text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setActionMenuId((cur) => (cur === notif._id ? null : notif._id))
                            }
                            aria-label="Notification actions"
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {actionMenuId === notif._id && (
                            <div
                              className={`absolute right-3 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1 z-50 text-left ${
                                openUpwards ? 'bottom-full mb-1' : 'top-full mt-1'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActionMenuId(null);
                                  handleOpenNotification(notif);
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-2"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                <span>Open Target</span>
                              </button>

                              {!notif.isRead && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkSingleRead(notif)}
                                  className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-2"
                                >
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Mark as Read</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setActionMenuId(null);
                                  setNotifToDelete(notif);
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center space-x-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (< md) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {items.map((notif) => {
                const meta = TYPE_META[notif.type] || TYPE_META.system;
                const TypeIcon = meta.icon;

                return (
                  <div
                    key={notif._id}
                    onClick={() => handleOpenNotification(notif)}
                    className={`p-4 flex items-start space-x-3 cursor-pointer active:bg-slate-100 dark:active:bg-slate-800/70 ${
                      !notif.isRead ? 'bg-sky-50/50 dark:bg-sky-950/20' : ''
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}
                    >
                      <TypeIcon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            notif.isRead
                              ? 'font-semibold text-slate-700 dark:text-slate-200'
                              : 'font-extrabold text-slate-900 dark:text-white'
                          }`}
                        >
                          {notif.title}
                        </p>
                        {!notif.isRead && (
                          <span className="w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {notif.message}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          {formatDateTime(notif.createdAt)}
                        </span>

                        <div
                          className="flex items-center space-x-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!notif.isRead && (
                            <button
                              type="button"
                              onClick={() => handleMarkSingleRead(notif)}
                              className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              title="Mark as read"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setNotifToDelete(notif)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Bar (Bottom) */}
        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 mt-auto">
          <div>
            Showing{' '}
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {total === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1}
            </span>
            –
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {Math.min(page * ITEMS_PER_PAGE, total)}
            </span>{' '}
            of <span className="font-bold text-slate-800 dark:text-slate-200">{total}</span>{' '}
            notifications
          </div>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page <= 1 || loading}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages || loading}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(notifToDelete)}
        title="Delete Notification"
        message="Are you sure you want to delete this notification? This action cannot be undone."
        itemName={notifToDelete?.title || ''}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setNotifToDelete(null)}
      />

      {/* Customer-only Ticket Detail Fallback */}
      <TicketDetailModal
        isOpen={Boolean(fallbackTicketId)}
        ticketId={fallbackTicketId}
        currentUser={user}
        isAdminManager={false}
        onClose={() => setFallbackTicketId(null)}
        onUpdated={() => fetchAllNotifications()}
      />
    </div>
  );
}
