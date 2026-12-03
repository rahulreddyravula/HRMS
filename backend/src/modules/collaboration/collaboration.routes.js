import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import collaborationController from './collaboration.controller.js';
import {
  addSubtaskValidation,
  addTaskCommentValidation,
  channelIdParamValidation,
  createChannelValidation,
  createMeetingValidation,
  createTaskValidation,
  dmPeerValidation,
  listTasksValidation,
  logTaskTimeValidation,
  postMessageValidation,
  reactMessageValidation,
  sendDmValidation,
  togglePinValidation,
  toggleSubtaskValidation,
  updateMeetingStatusValidation,
  updateTaskValidation,
} from './collaboration.validation.js';

const router = Router();

router.use(authenticate);

router.get('/unread-summary', collaborationController.getUnreadSummary);
router.get('/channels', collaborationController.listChannels);
router.post(
  '/channels',
  authorize('admin', 'hr', 'manager'),
  validate(createChannelValidation),
  collaborationController.createChannel
);
router.get(
  '/channels/:channelId/messages',
  validate(channelIdParamValidation),
  collaborationController.listChannelMessages
);
router.post(
  '/channels/:channelId/messages',
  validate(postMessageValidation),
  collaborationController.postMessage
);
router.patch(
  '/messages/:messageId/pin',
  authorize('admin', 'hr', 'manager'),
  validate(togglePinValidation),
  collaborationController.togglePinMessage
);

router.get('/tasks', validate(listTasksValidation), collaborationController.listTasks);
router.post('/tasks', validate(createTaskValidation), collaborationController.createTask);
router.patch('/tasks/:id', validate(updateTaskValidation), collaborationController.updateTask);
router.post(
  '/messages/:messageId/react',
  validate(reactMessageValidation),
  collaborationController.toggleReaction
);

router.get('/dm/peers', collaborationController.listDmPeers);
router.get(
  '/dm/:peerUserId',
  validate(dmPeerValidation),
  collaborationController.listDirectMessages
);
router.post(
  '/dm/:peerUserId',
  validate(sendDmValidation),
  collaborationController.sendDirectMessage
);

router.post(
  '/tasks/:id/subtasks',
  validate(addSubtaskValidation),
  collaborationController.addSubtask
);
router.patch(
  '/tasks/:id/subtasks/:subtaskId',
  validate(toggleSubtaskValidation),
  collaborationController.toggleSubtask
);
router.post(
  '/tasks/:id/comments',
  validate(addTaskCommentValidation),
  collaborationController.addTaskComment
);
router.post(
  '/tasks/:id/time-logs',
  validate(logTaskTimeValidation),
  collaborationController.logTaskTime
);

router.get('/meetings', collaborationController.listMeetings);
router.post(
  '/meetings',
  validate(createMeetingValidation),
  collaborationController.createMeeting
);
router.patch(
  '/meetings/:id/status',
  validate(updateMeetingStatusValidation),
  collaborationController.updateMeetingStatus
);

export default router;
