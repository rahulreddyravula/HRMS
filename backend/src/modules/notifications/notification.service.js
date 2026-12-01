import notificationRepository from './notification.repository.js';
import ApiError from '../../utils/ApiError.js';

export const notificationService = {
  createNotification: async ({ recipientId, title, message, type = 'system', metadata = {} }) => {
    try {
      return await notificationRepository.create({
        recipientId,
        title,
        message,
        type,
        metadata,
      });
    } catch (error) {
      console.error('[Notification] Failed to create notification:', error.message);
      return null;
    }
  },

  notifyMany: async (recipientIds, payload) => {
    try {
      const uniqueIds = [...new Set(recipientIds.filter(Boolean).map(String))];
      if (uniqueIds.length === 0) return [];
      const docs = uniqueIds.map((recipientId) => ({
        recipientId,
        ...payload,
      }));
      return await notificationRepository.createMany(docs);
    } catch (error) {
      console.error('[Notification] Failed to batch create notifications:', error.message);
      return [];
    }
  },

  listMyNotifications: async (recipientId, query) => {
    const { page, limit, isRead } = query;
    const { items, total, unreadCount } =
      await notificationRepository.findByRecipientPaginated({
        recipientId,
        isRead,
        page,
        limit,
      });

    return {
      notifications: items,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  markNotificationAsRead: async (notificationId, recipientId) => {
    const updated = await notificationRepository.markAsRead(notificationId, recipientId);
    if (!updated) {
      throw new ApiError(404, 'Notification not found.');
    }
    return updated;
  },

  markAllAsRead: async (recipientId) => {
    const result = await notificationRepository.markAllAsRead(recipientId);
    return { modifiedCount: result.modifiedCount || 0 };
  },
};

export default notificationService;
