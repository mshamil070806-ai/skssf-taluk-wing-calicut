import { Notification } from '../models/Notification.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export async function notify({
  recipientRole = 'area',
  recipientId = null,
  announcementId = null,
  areaId = null,
  type,
  title,
  message,
  link = '',
}) {
  try {
    return await Notification.create({
      recipientRole,
      recipientId,
      announcementId,
      areaId,
      type,
      title,
      message,
      link,
    });
  } catch (err) {
    console.error('[Notification] Failed to create:', err.message);
    return null;
  }
}

// Area on an admin alert identifies the sender. A direct message always
// belongs to its recipient, even when the account has no committee.
export function notificationFilter(user) {
  if (user.role === 'admin') return { recipientRole: 'admin', recipientId: { $in: [null, user._id] } };
  return {
    $or: [
      { recipientRole: 'all', recipientId: null },
      { recipientRole: 'area', recipientId: user._id },
      ...(user.areaId ? [{ recipientRole: 'area', recipientId: null, areaId: user.areaId }] : []),
      // Legacy reminders used a null committee to address the whole portal.
      // Never treat an unassigned report or score as a broadcast.
      { recipientRole: 'area', recipientId: null, areaId: null, type: { $in: ['deadline', 'announcement'] } },
    ],
  };
}

export async function notificationFeed(user, limit = 50, { before, selected, unreadOnly } = {}) {
  const filter = notificationFilter(user);
  const unread = { ...filter, readBy: { $ne: user._id } };
  const page = { ...(unreadOnly ? unread : filter) };
  if (selected) page._id = selected;
  else if (before) page._id = { $lt: before };
  const [rows, unreadCount] = await Promise.all([
    Notification.find(page)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean(),
    Notification.countDocuments(unread),
  ]);
  return {
    unreadCount,
    hasMore: rows.length > limit,
    notifications: rows.slice(0, limit).map(({ readBy, ...item }) => ({
      ...item,
      isRead: readBy?.some((id) => String(id) === String(user._id)) || false,
    })),
  };
}

// Both routers install authentication and role checks before these handlers.
export function mountNotificationRoutes(router) {
  router.get('/notifications', asyncHandler(async (req, res) => {
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 50));
    const before = typeof req.query.before === 'string' ? req.query.before : undefined;
    const selected = typeof req.query.notification === 'string' ? req.query.notification : undefined;
    res.set('Cache-Control', 'private, no-store');
    res.json(await notificationFeed(req.user, limit, { before, selected, unreadOnly: req.query.unreadOnly === '1' }));
  }));

  router.post('/notifications/read-all', asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { ...notificationFilter(req.user), readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );
    res.json({ ok: true });
  }));

  router.post('/notifications/:id/read', asyncHandler(async (req, res) => {
    const result = await Notification.updateOne(
      { ...notificationFilter(req.user), _id: req.params.id },
      { $addToSet: { readBy: req.user._id } }
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'Notification not found.' });
    res.json({ ok: true });
  }));
}
