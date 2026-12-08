import { atom, useAtomState } from '@zedux/react';
import { useCallback, useEffect } from 'react';
import apiClient from '../utils/apiClient';
import { dispatchToFrontendChannels } from '../utils/notificationChannels';

const initialNotificationState = {
  items: [],
  unreadCount: 0,
  total: 0,
  page: 1,
  totalPages: 1,
  loading: false,
  initialized: false,
};

export const notificationAtom = atom('notifications', initialNotificationState);

// Track IDs we have already dispatched to live toast/channels during this session
const announcedNotificationIds = new Set();
let isInitializedRef = false;
let lastUnreadCountRef = 0;
let inFlightPoll = null;

export const NOTIFICATION_REFRESH_EVENT = 'bd:notifications_refresh';

export function triggerNotificationRefresh() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_REFRESH_EVENT));
  }
}

export function useNotifications() {
  const [state, setState] = useAtomState(notificationAtom);

  const resetNotifications = useCallback(() => {
    announcedNotificationIds.clear();
    isInitializedRef = false;
    lastUnreadCountRef = 0;
    setState(initialNotificationState);
  }, [setState]);

  const fetchNotifications = useCallback(
    async ({ page = 1, limit = 20, silent = false, announceNew = false } = {}) => {
      if (!silent) {
        setState((prev) => ({ ...prev, loading: true }));
      }
      try {
        const res = await apiClient.get(`/api/notifications?page=${page}&limit=${limit}`);
        const incoming = res.data?.notifications || [];
        const unreadCount = res.data?.unreadCount ?? 0;
        const pagination = res.data?.pagination || {
          page,
          total: incoming.length,
          totalPages: 1,
        };

        if (announceNew && isInitializedRef) {
          for (const item of incoming) {
            if (!item.isRead && !announcedNotificationIds.has(item._id)) {
              announcedNotificationIds.add(item._id);
              dispatchToFrontendChannels(item, { showToast: true });
            }
          }
        } else {
          for (const item of incoming) {
            announcedNotificationIds.add(item._id);
          }
        }

        isInitializedRef = true;
        lastUnreadCountRef = unreadCount;

        setState((prev) => ({
          ...prev,
          items: incoming,
          unreadCount,
          total: pagination.total ?? incoming.length,
          page: pagination.page ?? page,
          totalPages: pagination.totalPages ?? 1,
          loading: false,
          initialized: true,
        }));
      } catch {
        setState((prev) => ({ ...prev, loading: false }));
      }
    },
    [setState]
  );

  const pollUnreadCount = useCallback(async () => {
    if (inFlightPoll) return inFlightPoll;
    inFlightPoll = (async () => {
      try {
        const res = await apiClient.get('/api/notifications/unread-count');
        const nextCount = res.data?.unreadCount ?? 0;

        if (!isInitializedRef || nextCount > lastUnreadCountRef) {
          await fetchNotifications({ page: 1, limit: 20, silent: true, announceNew: true });
        } else if (nextCount !== lastUnreadCountRef) {
          lastUnreadCountRef = nextCount;
          setState((prev) => ({ ...prev, unreadCount: nextCount }));
        }
      } catch {
        // Ignore background polling errors silently
      } finally {
        inFlightPoll = null;
      }
    })();
    return inFlightPoll;
  }, [fetchNotifications, setState]);

  const markAsRead = useCallback(
    async (id) => {
      if (!id) return;
      try {
        const res = await apiClient.patch(`/api/notifications/${id}/read`);
        const updated = res.data?.notification;
        const nextUnread = res.data?.unreadCount;
        if (typeof nextUnread === 'number') {
          lastUnreadCountRef = nextUnread;
        }
        setState((prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            item._id === id
              ? {
                  ...item,
                  ...(updated || {}),
                  isRead: true,
                  readAt: updated?.readAt || new Date().toISOString(),
                }
              : item
          ),
          unreadCount:
            typeof nextUnread === 'number' ? nextUnread : Math.max(prev.unreadCount - 1, 0),
        }));
      } catch {
        // Non-fatal
      }
    },
    [setState]
  );

  const markAllAsRead = useCallback(async () => {
    try {
      await apiClient.patch('/api/notifications/read-all');
      const now = new Date().toISOString();
      lastUnreadCountRef = 0;
      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) => ({ ...item, isRead: true, readAt: item.readAt || now })),
        unreadCount: 0,
      }));
    } catch {
      // Non-fatal
    }
  }, [setState]);

  const removeNotification = useCallback(
    async (id) => {
      if (!id) return;
      try {
        const res = await apiClient.delete(`/api/notifications/${id}`);
        const nextUnread = res.data?.unreadCount;
        if (typeof nextUnread === 'number') {
          lastUnreadCountRef = nextUnread;
        }
        setState((prev) => ({
          ...prev,
          items: prev.items.filter((item) => item._id !== id),
          total: Math.max(prev.total - 1, 0),
          unreadCount: typeof nextUnread === 'number' ? nextUnread : prev.unreadCount,
        }));
      } catch {
        // Non-fatal
      }
    },
    [setState]
  );

  return {
    notifications: state.items,
    unreadCount: state.unreadCount,
    total: state.total,
    page: state.page,
    totalPages: state.totalPages,
    loading: state.loading,
    initialized: state.initialized,
    fetchNotifications,
    pollUnreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    resetNotifications,
  };
}

/**
 * Single app-wide polling & event-driven sync hook (mount once in AppContent).
 */
export function useNotificationSync(userId) {
  const { fetchNotifications, pollUnreadCount, resetNotifications } = useNotifications();

  useEffect(() => {
    if (!userId) {
      resetNotifications();
      return undefined;
    }

    fetchNotifications({ page: 1, limit: 20, silent: true });

    const intervalId = setInterval(() => {
      pollUnreadCount();
    }, 15000);

    const handleRefresh = () => {
      pollUnreadCount();
    };

    window.addEventListener('focus', handleRefresh);
    window.addEventListener(NOTIFICATION_REFRESH_EVENT, handleRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener(NOTIFICATION_REFRESH_EVENT, handleRefresh);
    };
  }, [userId, fetchNotifications, pollUnreadCount, resetNotifications]);
}
