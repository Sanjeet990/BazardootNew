const Notification = require('../models/Notification');

/**
 * @desc    Get authenticated user's notifications (paginated, searchable, filterable + unread count)
 * @route   GET /api/notifications
 * @access  Private (any authenticated user, scoped strictly to req.user._id)
 */
const getMyNotifications = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);
    const skip = (page - 1) * limit;
    const filter = { recipient: req.user._id };

    const statusParam = String(req.query.status || '').trim().toLowerCase();
    if (req.query.unreadOnly === 'true' || statusParam === 'unread') {
      filter.isRead = false;
    } else if (statusParam === 'read') {
      filter.isRead = true;
    }

    const typeParam = String(req.query.type || '').trim();
    if (typeParam && typeParam !== 'all') {
      filter.type = typeParam;
    }

    const searchParam = String(req.query.search || '').trim();
    if (searchParam) {
      const escaped = searchParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { message: regex }];
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('actor', 'name email roles')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    console.error('getMyNotifications Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load notifications.' });
  }
};

/**
 * @desc    Get unread notification count for badge polling
 * @route   GET /api/notifications/unread-count
 * @access  Private
 */
const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });
    return res.status(200).json({ success: true, unreadCount });
  } catch (err) {
    console.error('getUnreadCount Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load unread count.' });
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    )
      .populate('actor', 'name email roles')
      .lean();

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      notification,
      unreadCount,
    });
  } catch (err) {
    console.error('markAsRead Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

/**
 * @desc    Mark all notifications for the current user as read
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      unreadCount: 0,
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    console.error('markAllAsRead Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark notifications as read.' });
  }
};

/**
 * @desc    Delete a single notification owned by current user
 * @route   DELETE /api/notifications/:id
 * @access  Private
 */
const deleteNotification = async (req, res) => {
  try {
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      unreadCount,
      message: 'Notification removed.',
    });
  } catch (err) {
    console.error('deleteNotification Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
