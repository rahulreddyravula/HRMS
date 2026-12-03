import notificationRepository from './notification.repository.js';
import userRepository from '../users/user.repository.js';
import { isMailerConfigured, sendNotificationEmails } from '../../utils/mailer.js';
import ApiError from '../../utils/ApiError.js';
import realtimeHub from '../../utils/realtimeHub.js';

const dispatchEmailNotifications = async ({ recipientIds, title, message, type }) => {
  if (!isMailerConfigured() || !recipientIds?.length) return;
  try {
    const emails = await userRepository.findActiveEmailsByIds(recipientIds);
    if (emails.length > 0) {
      await sendNotificationEmails({ recipients: emails, title, message, type });
    }
  } catch (error) {
    console.error('[Notification] Email dispatch failed:', error.message);
  }
};

export const notificationService = {
  createNotification: async ({ recipientId, title, message, type = 'system', metadata = {} }) => {
    try {
      const created = await notificationRepository.create({
        recipientId,
        title,
        message,
        type,
        metadata,
      });

      if (created && recipientId) {
        realtimeHub.emitNotification(recipientId, created);
        void dispatchEmailNotifications({
          recipientIds: [recipientId],
          title,
          message,
          type,
        });
      }

      return created;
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
      const created = await notificationRepository.createMany(docs);

      if (uniqueIds.length > 0) {
        realtimeHub.emitNotification(uniqueIds, {
          title: payload.title,
          message: payload.message,
          type: payload.type || 'system',
          metadata: payload.metadata || {},
        });
      }

      void dispatchEmailNotifications({
        recipientIds: uniqueIds,
        title: payload.title,
        message: payload.message,
        type: payload.type,
      });

      return created;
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

  getUnreadChannelCounts: async (recipientId) =>
    notificationRepository.getUnreadChannelCounts(recipientId),

  markChannelNotificationsAsRead: async (recipientId, channelId) =>
    notificationRepository.markChannelNotificationsAsRead(recipientId, channelId),

  markDmNotificationsAsRead: async (recipientId, senderId) =>
    notificationRepository.markDmNotificationsAsRead(recipientId, senderId),
};

export default notificationService;
