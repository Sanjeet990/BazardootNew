import { useState, useEffect, useCallback } from 'react';
import {
  UserCog,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Eye,
  UserPlus,
  Trash2,
  MessageSquare,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';
import { useDashboardTarget } from '../atoms/dashboardUiAtom';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import {
  TICKET_STATUS_META,
  TICKET_PRIORITY_META,
  AssignTicketModal,
  TicketDetailModal,
} from '../components/TicketModals';

/**
 * Admin & Super Admin -> Manage Tickets Page
 * View and manage all users' tickets: search, filter, assign/reassign,
 * update status/priority, post comments/internal notes with photos, and delete.
 */
export default function ManageTicketsPage() {
  const { user, activeRole } = useAuth();
  const ITEMS_PER_PAGE = 15;

  const isAgent = activeRole === 'customer_support_agent';
  const canManage = ['super_admin', 'admin', 'customer_support_manager'].includes(activeRole);
  const canDelete = ['super_admin', 'admin'].includes(activeRole);

  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState({
    totalAll: 0,
    open: 0,
    inProgress: 0,
    waitingOnUser: 0,
    resolved: 0,
    closed: 0,
    unassigned: 0,
    assignedToMe: 0,
    resolvedByMe: 0,
    urgentActive: 0,
    scope: 'team',
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assignedFilter, setAssignedFilter] = useState('all');

  const [actionMenuId, setActionMenuId] = useState(null);
  const [activeTicketId, setActiveTicketId] = useState(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const { dashboardTarget, clearTicketTarget } = useDashboardTarget();

  useEffect(() => {
    if (dashboardTarget?.ticketId) {
      setActiveTicketId(dashboardTarget.ticketId);
      clearTicketTarget();
    }
  }, [dashboardTarget?.ticketId, clearTicketTarget]);
  const [ticketToAssign, setTicketToAssign] = useState(null);
  const [ticketToDelete, setTicketToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchManagedTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/tickets/manage', {
        params: {
          page,
          limit: ITEMS_PER_PAGE,
          search,
          status: statusFilter,
          priority: priorityFilter,
          assigned: assignedFilter,
        },
      });
      const data = res.data?.data;
      setTickets(data?.tickets || []);
      setTotal(data?.total || 0);
      if (data?.stats) setStats(data.stats);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load managed tickets');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, priorityFilter, assignedFilter]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Manage Support Tickets',
      description: 'Admin & Super Admin portal to manage, assign, reassign, and resolve user support tickets.',
      keywords: 'manage tickets, support administration, bazardoot',
    });
  }, []);

  useEffect(() => {
    fetchManagedTickets();
  }, [fetchManagedTickets]);

  const handleConfirmDelete = async () => {
    if (!ticketToDelete) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/tickets/${ticketToDelete._id}`);
      toast.success(`Deleted ticket ${ticketToDelete.ticketNumber}`);
      setTicketToDelete(null);
      if (activeTicketId === ticketToDelete._id) setActiveTicketId(null);
      fetchManagedTickets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete ticket');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <UserCog className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {isAgent ? 'My Assigned Support Tickets' : 'Manage User Support Tickets'}
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isAgent
                ? 'Work through the tickets assigned to you: reply, update status, or escalate to a support manager'
                : 'Oversee all user tickets, assign or reassign staff, update statuses, and respond with comments & photos'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchManagedTickets}
          disabled={loading}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          {
            label: isAgent ? 'My Tickets' : 'Total Tickets',
            val: stats.totalAll,
            cls: 'text-slate-900 dark:text-white',
          },
          { label: 'Open', val: stats.open, cls: 'text-sky-600 dark:text-sky-400' },
          { label: 'In Progress', val: stats.inProgress, cls: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'Waiting User', val: stats.waitingOnUser, cls: 'text-amber-600 dark:text-amber-400' },
          {
            label: isAgent ? 'Resolved by Me' : 'Resolved / Closed',
            val: isAgent ? stats.resolvedByMe : stats.resolved + stats.closed,
            cls: 'text-emerald-600 dark:text-emerald-400',
          },
          { label: 'Unassigned Queue', val: stats.unassigned, cls: 'text-rose-600 dark:text-rose-400' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
            <p className={`text-xl font-black mt-0.5 ${item.cls}`}>{item.val}</p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ticket #, subject, user name, email..."
            className="w-full bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active (Open / In Progress / Waiting)</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting_on_user">Waiting on User</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Priority</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <select
            value={assignedFilter}
            onChange={(e) => {
              setAssignedFilter(e.target.value);
              setPage(1);
            }}
            className={`bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none ${isAgent ? 'hidden' : ''}`}
          >
            <option value="all">All Assignments</option>
            <option value="unassigned">Unassigned Only</option>
            <option value="assigned">Assigned Only</option>
            <option value="me">Assigned to Me</option>
          </select>
        </div>
      </div>

      {/* Tickets Management Table / Mobile Cards */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
        {/* Mobile Card List (< md) */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
          {tickets.length > 0 ? (
            tickets.map((t, idx) => {
              const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
              const priorityMeta = TICKET_PRIORITY_META[t.priority] || TICKET_PRIORITY_META.medium;
              const isNearBottom =
                tickets.length > 3
                  ? idx >= tickets.length - 2
                  : idx === tickets.length - 1 && tickets.length > 1;

              return (
                <div
                  key={t._id}
                  onClick={() => setActiveTicketId(t._id)}
                  className="p-3.5 space-y-2 cursor-pointer hover:bg-sky-50/50 dark:hover:bg-slate-800/60 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        {t.ticketNumber}
                      </span>
                      <p className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                        {t.subject}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        By: {t.createdBy?.name || 'User'} • Assigned: {t.assignedTo?.name || 'Unassigned'}
                      </p>
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setActionMenuId(actionMenuId === t._id ? null : t._id)}
                        aria-label="Row Actions"
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {actionMenuId === t._id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setActionMenuId(null)} />
                          <div
                            className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left ${
                              isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActionMenuId(null);
                                setActiveTicketId(t._id);
                              }}
                              className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View / Manage</span>
                            </button>
                            {(canManage || isAgent) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActionMenuId(null);
                                  setTicketToAssign(t);
                                }}
                                className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>
                                  {isAgent
                                    ? 'Escalate to Manager'
                                    : t.assignedTo
                                      ? 'Reassign Ticket'
                                      : 'Assign Ticket'}
                                </span>
                              </button>
                            )}
                            {canDelete && (
                              <>
                                <div className="border-t border-slate-100 dark:border-slate-800 my-1" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuId(null);
                                    setTicketToDelete(t);
                                  }}
                                  className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Ticket</span>
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${priorityMeta.badgeClass}`}
                      >
                        {priorityMeta.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-0.5">
                        <MessageSquare className="w-3 h-3" />
                        <span>{(t.comments || []).filter((c) => !c.isSystemEvent).length}</span>
                      </span>
                      {(t.photos || []).length > 0 && (
                        <span className="inline-flex items-center gap-0.5">
                          <ImageIcon className="w-3 h-3" />
                          <span>{t.photos.length}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-10 text-center text-xs text-slate-400">
              {loading ? 'Loading tickets...' : 'No tickets found matching your criteria.'}
            </div>
          )}
        </div>

        {/* Desktop / Tablet Table (>= md) */}
        <div className="hidden md:block w-full flex-1">
          <table className="w-full table-fixed text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-3.5 w-[15%]">Ticket #</th>
                <th className="py-3 px-3 w-[25%]">Subject</th>
                <th className="py-3 px-3 w-[18%]">Raised By</th>
                <th className="py-3 px-3 w-[15%]">Assigned To</th>
                <th className="py-3 px-2 w-[9%] text-center">Priority</th>
                <th className="py-3 px-2 w-[10%] text-center">Status</th>
                <th className="py-3 px-4 w-[8%] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {tickets.length > 0 ? (
                tickets.map((t, idx) => {
                  const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
                  const priorityMeta = TICKET_PRIORITY_META[t.priority] || TICKET_PRIORITY_META.medium;
                  const isNearBottom =
                    tickets.length > 3
                      ? idx >= tickets.length - 2
                      : idx === tickets.length - 1 && tickets.length > 1;

                  return (
                    <tr
                      key={t._id}
                      onClick={() => setActiveTicketId(t._id)}
                      className="transition-colors cursor-pointer hover:bg-sky-50/70 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                    >
                      <td className="py-3.5 px-3.5 min-w-0">
                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 truncate block">
                          {t.ticketNumber}
                        </span>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                          <span className="inline-flex items-center gap-0.5">
                            <MessageSquare className="w-3 h-3" />
                            <span>{(t.comments || []).filter((c) => !c.isSystemEvent).length}</span>
                          </span>
                          {(t.photos || []).length > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <ImageIcon className="w-3 h-3" />
                              <span>{t.photos.length}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate" title={t.subject}>
                          {t.subject}
                        </p>
                        <p className="text-[11px] text-slate-400 capitalize truncate">
                          {(t.category || 'general').replace(/_/g, ' ')}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {t.createdBy?.name || 'User'}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.createdBy?.email || t.createdBy?.mobile || ''}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 min-w-0">
                        {t.assignedTo ? (
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                            {t.assignedTo.name}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${priorityMeta.badgeClass}`}
                        >
                          {priorityMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      {/* Row Actions Triple-Dot Dropdown */}
                      <td onClick={(e) => e.stopPropagation()} className="py-3.5 px-4 text-right">
                        <div className="relative inline-block text-left">
                          <button
                            type="button"
                            onClick={() => setActionMenuId(actionMenuId === t._id ? null : t._id)}
                            aria-label="Row Actions"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {actionMenuId === t._id && (
                            <>
                              <div
                                className="fixed inset-0 z-40"
                                onClick={() => setActionMenuId(null)}
                              />
                              <div
                                className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                  isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuId(null);
                                    setActiveTicketId(t._id);
                                  }}
                                  className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View / Manage</span>
                                </button>

                                {(canManage || isAgent) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionMenuId(null);
                                      setTicketToAssign(t);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                  >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>
                                      {isAgent
                                        ? 'Escalate to Manager'
                                        : t.assignedTo
                                          ? 'Reassign Ticket'
                                          : 'Assign Ticket'}
                                    </span>
                                  </button>
                                )}

                                {canDelete && (
                                  <>
                                    <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActionMenuId(null);
                                        setTicketToDelete(t);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete Ticket</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {loading ? 'Loading tickets...' : 'No tickets found matching your criteria.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination (15 items/page) */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div>
            Showing <span className="font-bold text-slate-700 dark:text-slate-200">{tickets.length}</span> of{' '}
            <span className="font-bold text-slate-700 dark:text-slate-200">{total}</span> tickets (15 per page)
          </div>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
              Page {page} of {Math.ceil(total / ITEMS_PER_PAGE) || 1}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= Math.ceil(total / ITEMS_PER_PAGE)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Ticket Detail & Management Modal */}
      <TicketDetailModal
        isOpen={Boolean(activeTicketId)}
        ticketId={activeTicketId}
        refreshKey={detailRefreshKey}
        currentUser={user}
        isAdminManager={canManage}
        canRequestAssign={canManage || isAgent}
        onClose={() => setActiveTicketId(null)}
        onUpdated={() => fetchManagedTickets()}
        onRequestAssign={(t) => setTicketToAssign(t)}
      />

      {/* Assign / Reassign Modal */}
      <AssignTicketModal
        isOpen={Boolean(ticketToAssign)}
        ticket={ticketToAssign}
        onClose={() => setTicketToAssign(null)}
        onSuccess={() => {
          fetchManagedTickets();
          if (isAgent) {
            // After escalation the ticket belongs to the manager, so the agent's
            // detail view is closed instead of refetching a now-forbidden ticket.
            setActiveTicketId(null);
          } else {
            setDetailRefreshKey((k) => k + 1);
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(ticketToDelete)}
        title="Delete Support Ticket"
        message="Are you sure you want to permanently delete this ticket along with all comments and attached photos?"
        itemName={
          ticketToDelete ? `${ticketToDelete.ticketNumber} — ${ticketToDelete.subject}` : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setTicketToDelete(null)}
      />
    </div>
  );
}
