import { toast } from 'react-toastify';

/**
 * Modular Frontend Notification Channel Registry.
 * - `internal`: Active now. Shows in-app notifications (NotificationBell + react-toastify alerts).
 * - `browser`: Ready for Web Notification API integration when enabled.
 * - `capacitor`: Ready for Capacitor Push Notifications (@capacitor/push-notifications) on iOS/Android.
 */
const channelConfig = {
  internal: {
    enabled: true,
    showToastOnIncoming: true,
  },
  browser: {
    enabled: false, // Turn on later once Web Notification permission UX is enabled
  },
  capacitor: {
    enabled: false, // Turn on later once @capacitor/push-notifications & FCM/APNs are configured
  },
};

const frontendAdapters = {
  internal: async (notification, { showToast = true } = {}) => {
    if (!channelConfig.internal.enabled || !showToast || !channelConfig.internal.showToastOnIncoming) {
      return { delivered: true, mode: 'silent' };
    }
    toast.info(`${notification.title}: ${notification.message}`, {
      toastId: `notif-${notification._id}`,
      autoClose: 4500,
    });
    return { delivered: true, mode: 'toast' };
  },

  /**
   * Native Browser Notification adapter (Web Notification API).
   * Ready to activate by enabling `channelConfig.browser.enabled = true`.
   */
  browser: async (notification, { onClick } = {}) => {
    if (!channelConfig.browser.enabled) {
      return { skipped: true, reason: 'Browser notifications disabled (internal mode active)' };
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { skipped: true, reason: 'Browser Notification API unavailable' };
    }
    if (window.Notification.permission !== 'granted') {
      return { skipped: true, reason: 'Browser Notification permission not granted' };
    }

    const nativeNotif = new window.Notification(notification.title, {
      body: notification.message,
      tag: notification._id,
      data: notification.metadata || {},
    });

    if (typeof onClick === 'function') {
      nativeNotif.onclick = () => {
        window.focus();
        onClick(notification);
        nativeNotif.close();
      };
    }

    return { delivered: true };
  },

  /**
   * Capacitor Push Notification adapter (iOS / Android).
   * Ready to hook into @capacitor/push-notifications register/notification events later.
   */
  capacitor: async (notification) => {
    if (!channelConfig.capacitor.enabled) {
      return { skipped: true, reason: 'Capacitor Push adapter disabled (internal mode active)' };
    }
    const isNative =
      typeof window !== 'undefined' &&
      Boolean(window.Capacitor?.isNativePlatform?.());
    if (!isNative) {
      return { skipped: true, reason: 'Not running inside Capacitor native container' };
    }

    // Future hook: trigger local notification or sync with Capacitor PushNotifications plugin
    return { skipped: true, reason: `Capacitor adapter placeholder for ${notification._id}` };
  },
};

export const registerFrontendNotificationChannel = (name, handler) => {
  if (!name || typeof handler !== 'function') return;
  frontendAdapters[name] = handler;
};

export const setNotificationChannelEnabled = (name, enabled) => {
  if (channelConfig[name]) {
    channelConfig[name].enabled = Boolean(enabled);
  }
};

export const getNotificationChannelConfig = () => ({ ...channelConfig });

export const requestBrowserNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.requestPermission();
};

export const dispatchToFrontendChannels = async (notification, options = {}) => {
  if (!notification) return [];
  const requested = Array.isArray(notification.channels) && notification.channels.length > 0
    ? notification.channels
    : ['internal'];

  const results = await Promise.allSettled(
    requested
      .filter((ch) => typeof frontendAdapters[ch] === 'function')
      .map((ch) => frontendAdapters[ch](notification, options))
  );

  return results;
};
