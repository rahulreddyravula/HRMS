import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';
import { CHANNEL_TYPES } from './channel.model.js';
import { TASK_PRIORITIES, TASK_STATUSES } from './task.model.js';
import { MEETING_STATUSES, MEETING_TYPES } from './meeting.model.js';

const attachmentSchema = z.object({
  documentId: objectIdSchema,
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(100),
  sizeBytes: z.coerce.number().int().min(1),
});

export const createChannelValidation = {
  body: z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(400).optional().default(''),
    type: z.enum(CHANNEL_TYPES).default('project'),
    departmentId: objectIdSchema.optional().nullable(),
  }),
};

export const channelIdParamValidation = {
  params: z.object({ channelId: objectIdSchema }),
};

export const postMessageValidation = {
  params: z.object({ channelId: objectIdSchema }),
  body: z.object({
    content: z.string().trim().max(2000).default(''),
    isAnnouncement: z.boolean().optional().default(false),
    parentMessageId: objectIdSchema.optional().nullable(),
    attachments: z.array(attachmentSchema).max(5).optional().default([]),
  }).refine(
    (d) => d.content.length > 0 || (d.attachments && d.attachments.length > 0),
    { message: 'Message content or attachment is required' }
  ),
};

export const reactMessageValidation = {
  params: z.object({ messageId: objectIdSchema }),
  body: z.object({
    emoji: z.string().trim().min(1).max(16),
  }),
};

export const dmPeerValidation = {
  params: z.object({ peerUserId: objectIdSchema }),
};

export const sendDmValidation = {
  params: z.object({ peerUserId: objectIdSchema }),
  body: z.object({
    content: z.string().trim().max(2000).default(''),
    attachments: z.array(attachmentSchema).max(5).optional().default([]),
  }).refine(
    (d) => d.content.length > 0 || (d.attachments && d.attachments.length > 0),
    { message: 'Message content or attachment is required' }
  ),
};

export const createMeetingValidation = {
  body: z.object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional().default(''),
    meetingType: z.enum(MEETING_TYPES).default('project'),
    channelId: objectIdSchema.optional().nullable(),
    attendees: z.array(objectIdSchema).optional().default([]),
    startTime: z.string().trim().min(4),
    endTime: z.string().trim().min(4),
  }),
};

export const updateMeetingStatusValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(MEETING_STATUSES),
  }),
};

export const addSubtaskValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({ title: z.string().trim().min(1).max(160) }),
};

export const toggleSubtaskValidation = {
  params: z.object({ id: objectIdSchema, subtaskId: objectIdSchema }),
};

export const addTaskCommentValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({ text: z.string().trim().min(1).max(1000) }),
};

export const logTaskTimeValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    minutes: z.coerce.number().int().min(1).max(1440),
    note: z.string().trim().max(200).optional().default(''),
  }),
};

export const togglePinValidation = {
  params: z.object({ messageId: objectIdSchema }),
};

export const createTaskValidation = {
  body: z.object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(1500).optional().default(''),
    channelId: objectIdSchema.optional().nullable(),
    departmentId: objectIdSchema.optional().nullable(),
    assigneeId: objectIdSchema.optional().nullable(),
    priority: z.enum(TASK_PRIORITIES).default('medium'),
    status: z.enum(TASK_STATUSES).default('todo'),
    dueDate: z.string().optional().nullable(),
  }),
};

export const listTasksValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    assigneeId: objectIdSchema.optional(),
    channelId: objectIdSchema.optional(),
  }),
};

export const updateTaskValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(1500).optional(),
    assigneeId: objectIdSchema.optional().nullable(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    dueDate: z.string().optional().nullable(),
  }),
};
