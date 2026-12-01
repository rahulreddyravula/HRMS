import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import notificationService from './notification.service.js';

export const notificationController = {
  listMyNotifications: asyncHandler(async (req, res) => {
    const result = await notificationService.listMyNotifications(
      req.user._id,
      req.validatedQuery || req.query
    );
    return ApiResponse.send(res, 200, 'Notifications retrieved successfully', result);
  }),

  markAsRead: asyncHandler(async (req, res) => {
    const notification = await notificationService.markNotificationAsRead(
      req.params.id,
      req.user._id
    );
    return ApiResponse.send(res, 200, 'Notification marked as read', { notification });
  }),

  markAllAsRead: asyncHandler(async (req, res) => {
    const result = await notificationService.markAllAsRead(req.user._id);
    return ApiResponse.send(res, 200, 'All notifications marked as read', result);
  }),
};

export default notificationController;
