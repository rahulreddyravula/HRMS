import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import collaborationService from './collaboration.service.js';

export const collaborationController = {
  listChannels: asyncHandler(async (req, res) => {
    const result = await collaborationService.listChannels({ actorUser: req.user });
    return ApiResponse.send(res, 200, 'Channels retrieved successfully', result);
  }),

  createChannel: asyncHandler(async (req, res) => {
    const channel = await collaborationService.createChannel({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Channel created successfully', { channel });
  }),

  listChannelMessages: asyncHandler(async (req, res) => {
    const result = await collaborationService.listChannelMessages({
      channelId: req.params.channelId,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Channel messages retrieved successfully', result);
  }),

  postMessage: asyncHandler(async (req, res) => {
    const message = await collaborationService.postMessage({
      channelId: req.params.channelId,
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Message posted successfully', { message });
  }),

  togglePinMessage: asyncHandler(async (req, res) => {
    const message = await collaborationService.togglePinMessage({
      messageId: req.params.messageId,
    });
    return ApiResponse.send(res, 200, 'Message pin state updated', { message });
  }),

  createTask: asyncHandler(async (req, res) => {
    const task = await collaborationService.createTask({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Task created successfully', { task });
  }),

  listTasks: asyncHandler(async (req, res) => {
    const result = await collaborationService.listTasks({
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Tasks retrieved successfully', result);
  }),

  updateTask: asyncHandler(async (req, res) => {
    const task = await collaborationService.updateTask({
      id: req.params.id,
      payload: req.body,
    });
    return ApiResponse.send(res, 200, 'Task updated successfully', { task });
  }),

  toggleReaction: asyncHandler(async (req, res) => {
    const message = await collaborationService.toggleReaction({
      messageId: req.params.messageId,
      emoji: req.body.emoji,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Reaction updated', { message });
  }),

  listDmPeers: asyncHandler(async (req, res) => {
    const result = await collaborationService.listDmPeers({ actorUser: req.user });
    return ApiResponse.send(res, 200, 'DM peers retrieved', result);
  }),

  listDirectMessages: asyncHandler(async (req, res) => {
    const result = await collaborationService.listDirectMessages({
      actorUser: req.user,
      peerUserId: req.params.peerUserId,
    });
    return ApiResponse.send(res, 200, 'Direct messages retrieved', result);
  }),

  sendDirectMessage: asyncHandler(async (req, res) => {
    const message = await collaborationService.sendDirectMessage({
      actorUser: req.user,
      actorEmployee: req.employee,
      peerUserId: req.params.peerUserId,
      content: req.body.content,
      attachments: req.body.attachments || [],
    });
    return ApiResponse.send(res, 201, 'Direct message sent', { message });
  }),

  getUnreadSummary: asyncHandler(async (req, res) => {
    const summary = await collaborationService.getUnreadSummary({ actorUser: req.user });
    return ApiResponse.send(res, 200, 'Unread summary retrieved', summary);
  }),

  addSubtask: asyncHandler(async (req, res) => {
    const task = await collaborationService.addSubtask({
      id: req.params.id,
      title: req.body.title,
    });
    return ApiResponse.send(res, 201, 'Subtask added', { task });
  }),

  toggleSubtask: asyncHandler(async (req, res) => {
    const task = await collaborationService.toggleSubtask({
      id: req.params.id,
      subtaskId: req.params.subtaskId,
    });
    return ApiResponse.send(res, 200, 'Subtask toggled', { task });
  }),

  addTaskComment: asyncHandler(async (req, res) => {
    const task = await collaborationService.addTaskComment({
      id: req.params.id,
      text: req.body.text,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Comment added', { task });
  }),

  logTaskTime: asyncHandler(async (req, res) => {
    const task = await collaborationService.logTaskTime({
      id: req.params.id,
      minutes: req.body.minutes,
      note: req.body.note,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Time logged on task', { task });
  }),

  listMeetings: asyncHandler(async (req, res) => {
    const result = await collaborationService.listMeetings();
    return ApiResponse.send(res, 200, 'Meetings retrieved successfully', result);
  }),

  createMeeting: asyncHandler(async (req, res) => {
    const meeting = await collaborationService.createMeeting({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Meeting scheduled successfully', { meeting });
  }),

  updateMeetingStatus: asyncHandler(async (req, res) => {
    const meeting = await collaborationService.updateMeetingStatus({
      id: req.params.id,
      status: req.body.status,
    });
    return ApiResponse.send(res, 200, 'Meeting status updated', { meeting });
  }),
};

export default collaborationController;
