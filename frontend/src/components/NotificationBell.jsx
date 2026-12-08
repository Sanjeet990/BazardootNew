import { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Ticket,
  MessageSquare,
  UserCheck,
  RefreshCw,
  Inbox,
  X,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../atoms/authAtom';
import { useNotifications } from '../atoms/notificationAtom';
import { useDashboardTarget } from '../atoms/dashboardUiAtom';
import { navigateFromNotification } from '../utils/notificationNavigation';
import { TicketDetailModal } from './TicketModals';

function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const diffSec = Math.max(Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000), 0);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateInput).toLocaleDateString();
}

function NotificationTypeIcon({ type }) {
  switch (type) {
    case 'ticket_assigned':
      return (
        <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <UserCheck className="w-4 h-4" />
        </div>
      );
    case 'ticket_commented':
      return (
        <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <MessageSquare className="w-4 h-4" />
        </div>
      );
    case 'ticket_created':
    case 'ticket_updated':
      return (
        <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
          <Ticket className="w-4 h-4" />
        </div>
      );
    default:
      return (
        <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" />
        </div>
      );
  }
}

export default function NotificationBell({ onNavigate, compact = false }) {
  const { user, activeRole, switchRole } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    removeNotification,
  } = useNotifications();
  const { setDashboardTarget } = useDashboardTarget();

  const [open, setOpen] = useState(false);
  const [fallbackTicketId, setFallbackTicketId] = useState(null);
  const dropdownRef = useRef(null);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications({ page: 1, limit: 20, silent: false });
    }
  };

  const handleNotificationClick = (notif) => {
    if (!notif.isRead) {
      void markAsRead(notif._id);
    }
    setOpen(false);

    navigateFromNotification(notif, {
      user,
      activeRole,
      switchRole,
      setDashboardTarget,
      onNavigate,
      onOpenFallbackTicket: (ticketId) => setFallbackTicketId(ticketId),
    });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className={`relative flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all active:scale-95 ${
          compact ? 'w-9 h-9 rounded-full' : 'p-2 rounded-xl'
        }`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none flex items-center justify-center ring-2 ring-white dark:ring-slate-950 shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-full sm:mt-2 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
          role="dialog"
          aria-label="Notifications panel"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60">
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => fetchNotifications({ page: 1, limit: 20, silent: false })}
                disabled={loading}
                title="Refresh notifications"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Mark all as read"
                  className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="sm:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Notification Items List */}
          <div className="max-h-[65vh] sm:max-h-[400px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading && notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                  <Inbox className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  No notifications yet
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Ticket updates, comments, and assignments will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  onClick={() => handleNotificationClick(notif)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNotificationClick(notif);
                    }
                  }}
                  className={`group px-4 py-3 flex items-start space-x-3 cursor-pointer transition-colors ${
                    notif.isRead
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      : 'bg-sky-50/70 dark:bg-sky-950/25 hover:bg-sky-100/60 dark:hover:bg-sky-950/40'
                  }`}
                >
                  <NotificationTypeIcon type={notif.type} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs leading-snug line-clamp-1 ${
                          notif.isRead
                            ? 'font-semibold text-slate-700 dark:text-slate-200'
                            : 'font-extrabold text-slate-900 dark:text-white'
                        }`}
                      >
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 shrink-0 mt-1"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                        {formatRelativeTime(notif.createdAt)}
                      </span>

                      <div
                        className="flex items-center space-x-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => markAsRead(notif._id)}
                            title="Mark as read"
                            className="p-1 rounded-md text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-900/50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeNotification(notif._id)}
                          title="Delete notification"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate?.('notifications');
              }}
              className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors shadow-sm"
            >
              <span>All Notifications</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Fallback Ticket Modal when a customer-only user clicks a ticket notification */}
      <TicketDetailModal
        isOpen={Boolean(fallbackTicketId)}
        ticketId={fallbackTicketId}
        currentUser={user}
        isAdminManager={false}
        onClose={() => setFallbackTicketId(null)}
        onUpdated={() => fetchNotifications({ page: 1, limit: 20, silent: true })}
      />
    </div>
  );
}
