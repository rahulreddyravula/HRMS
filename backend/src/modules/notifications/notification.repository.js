import Notification from './notification.model.js';

export const notificationRepository = {
  create: async (data) => Notification.create(data),

  createMany: async (items) => {
    if (!items || items.length === 0) return [];
    return Notification.insertMany(items);
  },

  findByRecipientPaginated: async ({ recipientId, isRead, page = 1, limit = 20 }) => {
    const filter = { recipientId };
    if (typeof isRead === 'boolean') {
      filter.isRead = isRead;
    }

    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientId, isRead: false }),
    ]);

    return { items, total, unreadCount };
  },

  markAsRead: async (notificationId, recipientId) => {
    return Notification.findOneAndUpdate(
      { _id: notificationId, recipientId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
  },

  markAllAsRead: async (recipientId) => {
    return Notification.updateMany(
      { recipientId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
  },
};

export default notificationRepository;
