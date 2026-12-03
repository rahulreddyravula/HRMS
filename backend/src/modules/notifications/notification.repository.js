import mongoose from 'mongoose';
import Notification from './notification.model.js';

const toIdVariants = (value) => {
  const str = String(value);
  return mongoose.Types.ObjectId.isValid(str)
    ? [str, new mongoose.Types.ObjectId(str)]
    : [str];
};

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

  getUnreadChannelCounts: async (recipientId) => {
    const rows = await Notification.aggregate([
      {
        $match: {
          recipientId: new mongoose.Types.ObjectId(String(recipientId)),
          isRead: false,
          type: { $in: ['channel_message', 'mention', 'announcement'] },
          'metadata.channelId': { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: { $toString: '$metadata.channelId' },
          count: { $sum: 1 },
        },
      },
    ]);
    return new Map(rows.map((r) => [String(r._id), r.count]));
  },

  markChannelNotificationsAsRead: async (recipientId, channelId) => {
    return Notification.updateMany(
      {
        recipientId,
        isRead: false,
        type: { $in: ['channel_message', 'mention', 'announcement'] },
        'metadata.channelId': { $in: toIdVariants(channelId) },
      },
      { $set: { isRead: true, readAt: new Date() } }
    );
  },

  markDmNotificationsAsRead: async (recipientId, senderId) => {
    return Notification.updateMany(
      {
        recipientId,
        isRead: false,
        type: 'direct_message',
        'metadata.senderId': { $in: toIdVariants(senderId) },
      },
      { $set: { isRead: true, readAt: new Date() } }
    );
  },
};

export default notificationRepository;
