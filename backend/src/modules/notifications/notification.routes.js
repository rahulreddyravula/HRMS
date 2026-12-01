import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import validate from '../../middleware/validate.js';
import notificationController from './notification.controller.js';
import {
  listNotificationsValidation,
  markNotificationReadValidation,
} from './notification.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listNotificationsValidation), notificationController.listMyNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch(
  '/:id/read',
  validate(markNotificationReadValidation),
  notificationController.markAsRead
);

export default router;
