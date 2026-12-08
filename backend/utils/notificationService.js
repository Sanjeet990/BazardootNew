const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Pluggable channel adapter registry.
 * Currently `internal` persists notifications to MongoDB.
 * Future adapters (`browser`, `capacitor`) can be registered or replaced here
 * without changing any business-logic callers.
 */
const channelAdapters = {
  internal: async (notifications) => {
    if (!notifications || notifications.length === 0) return [];
    const created = await Notification.insertMany(notifications, { ordered: false });
    return created;
  },
  // Placeholder adapter for future Server-Side Web Push (VAPID / Service Worker)
  browser: async () => ({ skipped: true, reason: 'Web Push adapter not configured yet' }),
  // Placeholder adapter for future Capacitor Push (FCM / APNs device tokens)
  capacitor: async () => ({ skipped: true, reason: 'Capacitor Push adapter not configured yet' }),
};

/**
 * Register or override a delivery channel adapter at runtime.
 * @param {string} channelName - e.g. 'internal', 'browser', 'capacitor'
 * @param {Function} handler - async function receiving created notification docs & context
 */
const registerChannelAdapter = (channelName, handler) => {
  if (!channelName || typeof handler !== 'function') {
    throw new Error('Channel name and adapter function are required');
  }
  channelAdapters[channelName] = handler;
};

/**
 * Normalize and deduplicate recipient IDs, optionally excluding the actor.
 */
const normalizeRecipients = (recipients = [], actorId = null, excludeActor = false) => {
  const actorStr = actorId ? actorId.toString() : null;
  const seen = new Set();
  const result = [];

  for (const raw of recipients) {
    if (!raw) continue;
    const idStr = raw._id ? raw._id.toString() : raw.toString();
    if (!idStr) continue;
    if (excludeActor && actorStr && idStr === actorStr) continue;
    if (!seen.has(idStr)) {
      seen.add(idStr);
      result.push(idStr);
    }
  }

  return result;
};

/**
 * Send a notification to one or more users across configured channels.
 * Never throws on optional external channel failure; returns created internal docs.
 */
const sendNotification = async ({
  recipients = [],
  actorId = null,
  type = 'system',
  title,
  message,
  entityType = null,
  entityId = null,
  actionUrl = null,
  metadata = {},
  channels = ['internal'],
  excludeActor = false,
}) => {
  if (!title || !message) return [];

  const targetIds = normalizeRecipients(recipients, actorId, excludeActor);
  if (targetIds.length === 0) return [];

  const activeChannels = Array.isArray(channels) && channels.length > 0 ? channels : ['internal'];
  const now = new Date();

  const docs = targetIds.map((recipientId) => ({
    recipient: recipientId,
    actor: actorId || null,
    type,
    title: String(title).slice(0, 200),
    message: String(message).slice(0, 1000),
    entityType,
    entityId: entityId || null,
    actionUrl,
    channels: activeChannels,
    deliveryStatus: {
      internal: {
        sent: activeChannels.includes('internal'),
        sentAt: activeChannels.includes('internal') ? now : null,
      },
      browser: { sent: false, sentAt: null, error: null },
      capacitor: { sent: false, sentAt: null, error: null },
    },
    metadata: metadata || {},
    isRead: false,
  }));

  let createdNotifications = [];

  if (activeChannels.includes('internal') && channelAdapters.internal) {
    createdNotifications = await channelAdapters.internal(docs);
  }

  // Dispatch any additional non-internal adapters asynchronously without failing the main request
  const externalChannels = activeChannels.filter((c) => c !== 'internal' && channelAdapters[c]);
  if (externalChannels.length > 0) {
    await Promise.allSettled(
      externalChannels.map((channel) =>
        channelAdapters[channel](createdNotifications.length > 0 ? createdNotifications : docs, {
          type,
          title,
          message,
          entityType,
          entityId,
          actionUrl,
          metadata,
        })
      )
    );
  }

  return createdNotifications;
};

/**
 * Notify all active Admin and Super Admin users.
 */
const notifyAdmins = async (payload) => {
  const adminUsers = await User.find({
    roles: { $in: ['super_admin', 'admin'] },
    isActive: true,
  })
    .select('_id')
    .lean();

  const adminIds = adminUsers.map((u) => u._id);
  return sendNotification({
    ...payload,
    recipients: adminIds,
  });
};

module.exports = {
  sendNotification,
  notifyAdmins,
  registerChannelAdapter,
  getRegisteredChannels: () => Object.keys(channelAdapters),
};
