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

// An area on a report alert identifies its sender, not its recipient.
export function notificationFilter(user) {
  if (user.role === 'admin') return { recipientRole: 'admin' };
  return {
    $or: [
      { recipientRole: 'all' },
      { recipientRole: 'area', recipientId: user._id },
      { recipientRole: 'area', recipientId: null, areaId: { $in: user.areaId ? [null, user.areaId] : [null] } },
    ],
  };
}

export async function notificationFeed(user, limit = 50, before) {
  const filter = notificationFilter(user);
  const [rows, unreadCount] = await Promise.all([
    Notification.find(before ? { ...filter, _id: { $lt: before } } : filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean(),
    Notification.countDocuments({ ...filter, readBy: { $ne: user._id } }),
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
    res.json(await notificationFeed(req.user, limit, before));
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
