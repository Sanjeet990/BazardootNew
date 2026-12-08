import { useState, useEffect, useCallback } from 'react';
import {
  Ticket,
  Plus,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Image as ImageIcon,
  History,
  Inbox,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';
import { useDashboardTarget } from '../atoms/dashboardUiAtom';
import {
  TICKET_STATUS_META,
  TICKET_PRIORITY_META,
  CreateTicketModal,
  TicketDetailModal,
} from '../components/TicketModals';

/**
 * User Support -> Tickets Page
 * Users can raise new tickets (with photos), view active & old/closed tickets,
 * comment with photos, and view tickets assigned to them.
 */
export default function SupportTicketsPage() {
  const { user, activeRole } = useAuth();
  const ITEMS_PER_PAGE = 15;

  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [counts, setCounts] = useState({ totalAll: 0, active: 0, old: 0, assigned: 0 });
  const [loading, setLoading] = useState(true);

  const [bucket, setBucket] = useState('all'); // 'all' | 'active' | 'old'
  const [scope, setScope] = useState('all'); // 'all' | 'my' | 'assigned'
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState(null);
  const { dashboardTarget, clearTicketTarget } = useDashboardTarget();

  useEffect(() => {
    if (dashboardTarget?.ticketId) {
      setActiveTicketId(dashboardTarget.ticketId);
      clearTicketTarget();
    }
  }, [dashboardTarget?.ticketId, clearTicketTarget]);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/tickets', {
        params: {
          page,
          limit: ITEMS_PER_PAGE,
          bucket,
          scope,
          status: statusFilter,
          priority: priorityFilter,
          search,
        },
      });
      const data = res.data?.data;
      setTickets(data?.tickets || []);
      setTotal(data?.total || 0);
      setCounts(data?.counts || { totalAll: 0, active: 0, old: 0, assigned: 0 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, [page, bucket, scope, statusFilter, priorityFilter, search]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Support Tickets',
      description: 'Raise support tickets, attach photos, reply with comments, and review old tickets.',
      keywords: 'support tickets, helpdesk, bazardoot',
    });
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const isAdmin = activeRole === 'super_admin' || activeRole === 'admin';

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Support Tickets &amp; History
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Create tickets with photos, track responses, and access your old resolved or closed tickets
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-md shadow-sky-600/20 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>New Ticket</span>
          </button>
          <button
            type="button"
            onClick={fetchTickets}
            disabled={loading}
            title="Refresh Tickets"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Bucket Tabs (All, Active, Old Tickets, Assigned to Me) + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All Tickets (${counts.totalAll})`, icon: Ticket, scopeVal: 'all' },
            { id: 'active', label: `Active (${counts.active})`, icon: Inbox, scopeVal: 'all' },
            { id: 'old', label: `Old / Closed (${counts.old})`, icon: History, scopeVal: 'all' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = scope === 'all' && bucket === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.scopeVal);
                  setBucket(tab.id);
                  setPage(1);
                }}
                className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          {counts.assigned > 0 && (
            <button
              type="button"
              onClick={() => {
                setScope('assigned');
                setBucket('all');
                setPage(1);
              }}
              className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                scope === 'assigned'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>Assigned to Me ({counts.assigned})</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ticket # or subject..."
              className="w-full sm:w-56 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
            >
              <option value="all">All Status</option>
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
          </div>
        </div>
      </div>

      {/* Tickets Table / Mobile Cards */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
        {/* Mobile Card List (< md) */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
          {tickets.length > 0 ? (
            tickets.map((t) => {
              const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
              const priorityMeta = TICKET_PRIORITY_META[t.priority] || TICKET_PRIORITY_META.medium;
              return (
                <div
                  key={t._id}
                  onClick={() => setActiveTicketId(t._id)}
                  className="p-3.5 space-y-2 cursor-pointer hover:bg-sky-50/50 dark:hover:bg-slate-800/60 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                        {t.ticketNumber}
                      </span>
                      <p className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                        {t.subject}
                      </p>
                      <p className="text-[11px] text-slate-400 capitalize mt-0.5">
                        {(t.category || 'general').replace(/_/g, ' ')} • Assigned: {t.assignedTo?.name || 'Unassigned'}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : '—'}
                    </span>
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
              {loading ? 'Loading tickets...' : 'No tickets found.'}
            </div>
          )}
        </div>

        {/* Desktop / Tablet Table (>= md) */}
        <div className="hidden md:block w-full flex-1">
          <table className="w-full table-fixed text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-3.5 w-[16%]">Ticket #</th>
                <th className="py-3 px-3 w-[34%]">Subject &amp; Category</th>
                <th className="py-3 px-3 w-[16%]">Assigned To</th>
                <th className="py-3 px-2 w-[10%] text-center">Priority</th>
                <th className="py-3 px-2 w-[12%] text-center">Status</th>
                <th className="py-3 px-3 w-[12%] text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {tickets.length > 0 ? (
                tickets.map((t) => {
                  const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
                  const priorityMeta = TICKET_PRIORITY_META[t.priority] || TICKET_PRIORITY_META.medium;
                  return (
                    <tr
                      key={t._id}
                      onClick={() => setActiveTicketId(t._id)}
                      className="transition-colors cursor-pointer hover:bg-sky-50/70 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                    >
                      <td className="py-3.5 px-3.5 min-w-0">
                        <span className="font-mono font-bold text-sky-600 dark:text-sky-400 truncate block">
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
                        <span className="truncate block text-slate-700 dark:text-slate-300 font-medium">
                          {t.assignedTo?.name || 'Unassigned'}
                        </span>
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

                      <td className="py-3.5 px-3 text-right text-[11px] text-slate-500 dark:text-slate-400">
                        {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {loading ? 'Loading tickets...' : 'No tickets found.'}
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

      {/* Create Ticket Modal */}
      <CreateTicketModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={() => fetchTickets()}
      />

      {/* Ticket Detail & Thread Modal */}
      <TicketDetailModal
        isOpen={Boolean(activeTicketId)}
        ticketId={activeTicketId}
        currentUser={user}
        isAdminManager={isAdmin}
        onClose={() => setActiveTicketId(null)}
        onUpdated={() => fetchTickets()}
      />
    </div>
  );
}
