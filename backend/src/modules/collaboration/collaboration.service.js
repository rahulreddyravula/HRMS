import ApiError from '../../utils/ApiError.js';
import realtimeHub from '../../utils/realtimeHub.js';
import Channel from './channel.model.js';
import Message from './message.model.js';
import DirectMessage from './directMessage.model.js';
import Task from './task.model.js';
import Meeting from './meeting.model.js';
import Employee from '../employees/employee.model.js';
import User from '../users/user.model.js';
import notificationService from '../notifications/notification.service.js';

export const extractMentionTokens = (content) => {
  const tokens = new Set();
  const matches = String(content || '').matchAll(/@([A-Za-z0-9._-]{2,40})/g);
  for (const m of matches) {
    tokens.add(m[1].toLowerCase());
  }
  return [...tokens];
};

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const ensureDefaultChannels = async () => {
  const count = await Channel.countDocuments();
  if (count > 0) return;

  await Channel.insertMany([
    {
      name: 'general',
      slug: 'general',
      description: 'Company-wide team collaboration and daily check-ins',
      type: 'general',
    },
    {
      name: 'announcements',
      slug: 'announcements',
      description: 'Official HR, leadership, and company policy updates',
      type: 'announcement',
    },
  ]);
};

export const collaborationService = {
  listChannels: async () => {
    await ensureDefaultChannels();
    const channels = await Channel.find({ isArchived: false })
      .populate('departmentId', 'name')
      .sort({ type: 1, name: 1 })
      .lean();
    return { channels };
  },

  createChannel: async ({ payload, actorUser }) => {
    const slug = slugify(payload.name);
    if (!slug) {
      throw new ApiError(400, 'Channel name must include alphanumeric characters.');
    }
    const exists = await Channel.exists({ slug });
    if (exists) {
      throw new ApiError(409, `Channel #${slug} already exists.`);
    }

    const channel = await Channel.create({
      ...payload,
      slug,
      createdBy: actorUser._id,
    });

    return Channel.findById(channel._id).populate('departmentId', 'name').lean();
  },

  listChannelMessages: async ({ channelId }) => {
    const channel = await Channel.findById(channelId).lean();
    if (!channel) {
      throw new ApiError(404, 'Channel not found.');
    }

    const messages = await Message.find({ channelId })
      .populate('senderId', 'email role')
      .populate('senderEmployeeId', 'employeeCode firstName lastName designation')
      .sort({ createdAt: 1 })
      .limit(150)
      .lean();

    return { channel, messages };
  },

  postMessage: async ({ channelId, payload, actorUser, actorEmployee }) => {
    const channel = await Channel.findById(channelId).lean();
    if (!channel) {
      throw new ApiError(404, 'Channel not found.');
    }

    const isAnnouncement =
      channel.type === 'announcement' ||
      (Boolean(payload.isAnnouncement) && ['admin', 'hr', 'manager'].includes(actorUser.role));

    if (channel.type === 'announcement' && !['admin', 'hr', 'manager'].includes(actorUser.role)) {
      throw new ApiError(403, 'Only Admin, HR, or Managers can post in #announcements.');
    }

    const mentionTokens = extractMentionTokens(payload.content);
    let mentionedUserIds = [];
    if (mentionTokens.length > 0) {
      const activeEmps = await Employee.find({
        employmentStatus: { $in: ['active', 'on_leave', 'probation'] },
      })
        .select('userId employeeCode firstName lastName')
        .lean();

      mentionedUserIds = activeEmps
        .filter((e) => {
          const code = String(e.employeeCode || '').toLowerCase();
          const first = String(e.firstName || '').toLowerCase();
          const full = `${first}${String(e.lastName || '').toLowerCase()}`;
          return mentionTokens.some((t) => t === code || t === first || t === full);
        })
        .map((e) => e.userId)
        .filter((uid) => uid && String(uid) !== String(actorUser._id));
    }

    const message = await Message.create({
      channelId,
      senderId: actorUser._id,
      senderEmployeeId: actorEmployee?._id || null,
      content: payload.content || '(Attachment)',
      isAnnouncement,
      parentMessageId: payload.parentMessageId || null,
      attachments: payload.attachments || [],
      mentions: mentionedUserIds,
    });

    if (mentionedUserIds.length > 0) {
      await notificationService.notifyMany(mentionedUserIds, {
        title: `Mentioned in #${channel.name}`,
        message: `${
          actorEmployee
            ? `${actorEmployee.firstName} ${actorEmployee.lastName}`.trim()
            : actorUser.email
        }: ${String(payload.content || '').slice(0, 140)}`,
        type: 'mention',
        metadata: { channelId: channel._id, messageId: message._id },
      });
      realtimeHub.sendToUsers(mentionedUserIds, {
        type: 'mention_alert',
        channelId: String(channel._id),
        channelName: channel.name,
      });
    }

    if (isAnnouncement) {
      const activeEmployees = await Employee.find({
        employmentStatus: { $in: ['active', 'on_leave', 'probation'] },
      })
        .select('userId')
        .lean();
      const recipientIds = activeEmployees
        .map((e) => e.userId)
        .filter((uid) => uid && String(uid) !== String(actorUser._id));
      await notificationService.notifyMany(recipientIds, {
        title: `Announcement in #${channel.name}`,
        message: payload.content.slice(0, 160),
        type: 'announcement',
        metadata: { channelId: channel._id, messageId: message._id },
      });
    }

    const populated = await Message.findById(message._id)
      .populate('senderId', 'email role')
      .populate('senderEmployeeId', 'employeeCode firstName lastName designation')
      .lean();

    realtimeHub.broadcast({
      type: 'channel_message',
      channelId: String(channelId),
      message: populated,
    });

    return populated;
  },

  toggleReaction: async ({ messageId, emoji, actorUser }) => {
    const message = await Message.findById(messageId);
    if (!message) throw new ApiError(404, 'Message not found.');

    const uid = String(actorUser._id);
    const existing = message.reactions.find((r) => r.emoji === emoji);
    if (!existing) {
      message.reactions.push({ emoji, userIds: [actorUser._id] });
    } else {
      const hasReacted = existing.userIds.some((id) => String(id) === uid);
      if (hasReacted) {
        existing.userIds = existing.userIds.filter((id) => String(id) !== uid);
      } else {
        existing.userIds.push(actorUser._id);
      }
      message.reactions = message.reactions.filter((r) => r.userIds.length > 0);
    }

    await message.save();
    const updated = message.toObject();
    realtimeHub.broadcast({
      type: 'message_reaction',
      channelId: String(message.channelId),
      messageId: String(message._id),
      reactions: updated.reactions,
    });
    return updated;
  },

  listDmPeers: async ({ actorUser }) => {
    const employees = await Employee.find({
      employmentStatus: { $in: ['active', 'on_leave', 'probation'] },
      userId: { $ne: actorUser._id },
    })
      .select('userId employeeCode firstName lastName designation')
      .sort({ firstName: 1 })
      .lean();
    const onlineSet = new Set(realtimeHub.getOnlineUserIds());
    return {
      peers: employees.map((emp) => ({
        ...emp,
        isOnline: onlineSet.has(String(emp.userId)),
      })),
    };
  },

  listDirectMessages: async ({ actorUser, peerUserId }) => {
    const messages = await DirectMessage.find({
      $or: [
        { senderId: actorUser._id, recipientId: peerUserId },
        { senderId: peerUserId, recipientId: actorUser._id },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(150)
      .lean();
    return { messages };
  },

  sendDirectMessage: async ({ actorUser, peerUserId, content, attachments = [] }) => {
    const recipient = await User.findById(peerUserId).select('_id isActive').lean();
    if (!recipient) {
      throw new ApiError(404, 'Recipient user not found.');
    }
    if (!recipient.isActive) {
      throw new ApiError(400, 'Cannot send direct messages to an inactive user.');
    }
    const dm = await DirectMessage.create({
      senderId: actorUser._id,
      recipientId: peerUserId,
      content: content || '(Attachment)',
      attachments,
    });
    const obj = dm.toObject();
    realtimeHub.sendToUsers([actorUser._id, peerUserId], {
      type: 'direct_message',
      message: obj,
    });
    return obj;
  },

  togglePinMessage: async ({ messageId }) => {
    const message = await Message.findById(messageId);
    if (!message) {
      throw new ApiError(404, 'Message not found.');
    }
    message.isPinned = !message.isPinned;
    await message.save();
    return message.toObject();
  },

  createTask: async ({ payload, actorUser }) => {
    let assigneeEmp = null;
    if (payload.assigneeId) {
      assigneeEmp = await Employee.findById(payload.assigneeId).lean();
      if (!assigneeEmp) {
        throw new ApiError(404, 'Assignee employee not found.');
      }
    }

    const task = await Task.create({
      ...payload,
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
      createdBy: actorUser._id,
      completedAt: payload.status === 'done' ? new Date() : null,
    });

    if (assigneeEmp?.userId && String(assigneeEmp.userId) !== String(actorUser._id)) {
      await notificationService.createNotification({
        recipientId: assigneeEmp.userId,
        title: 'New Task Assigned',
        message: `You were assigned "${task.title}" (${task.priority} priority).`,
        type: 'task_assigned',
        metadata: { taskId: task._id },
      });
    }

    return Task.findById(task._id)
      .populate('assigneeId', 'employeeCode firstName lastName designation')
      .populate('departmentId', 'name')
      .populate('channelId', 'name')
      .lean();
  },

  listTasks: async ({ query }) => {
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.assigneeId) filter.assigneeId = query.assigneeId;
    if (query.channelId) filter.channelId = query.channelId;

    const skip = (query.page - 1) * query.limit;
    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('assigneeId', 'employeeCode firstName lastName designation')
        .populate('departmentId', 'name')
        .populate('channelId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Task.countDocuments(filter),
    ]);

    return {
      tasks,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  updateTask: async ({ id, payload }) => {
    const task = await Task.findById(id);
    if (!task) {
      throw new ApiError(404, 'Task not found.');
    }

    Object.assign(task, {
      ...payload,
      ...(payload.dueDate !== undefined
        ? { dueDate: payload.dueDate ? new Date(payload.dueDate) : null }
        : {}),
    });

    if (payload.status === 'done' && !task.completedAt) {
      task.completedAt = new Date();
    } else if (payload.status && payload.status !== 'done') {
      task.completedAt = null;
    }

    await task.save();

    return Task.findById(task._id)
      .populate('assigneeId', 'employeeCode firstName lastName designation')
      .populate('departmentId', 'name')
      .populate('channelId', 'name')
      .lean();
  },

  addSubtask: async ({ id, title }) => {
    const task = await Task.findById(id);
    if (!task) throw new ApiError(404, 'Task not found.');
    task.subtasks.push({ title, completed: false });
    await task.save();
    return task.toObject();
  },

  toggleSubtask: async ({ id, subtaskId }) => {
    const task = await Task.findById(id);
    if (!task) throw new ApiError(404, 'Task not found.');
    const sub = task.subtasks.id(subtaskId);
    if (!sub) throw new ApiError(404, 'Subtask not found.');
    sub.completed = !sub.completed;
    await task.save();
    return task.toObject();
  },

  addTaskComment: async ({ id, text, actorUser, actorEmployee }) => {
    const task = await Task.findById(id);
    if (!task) throw new ApiError(404, 'Task not found.');
    const authorName = actorEmployee
      ? `${actorEmployee.firstName} ${actorEmployee.lastName}`.trim()
      : actorUser.email;
    task.comments.push({ authorId: actorUser._id, authorName, text });
    await task.save();
    return task.toObject();
  },

  logTaskTime: async ({ id, minutes, note, actorUser, actorEmployee }) => {
    const task = await Task.findById(id);
    if (!task) throw new ApiError(404, 'Task not found.');
    const userName = actorEmployee
      ? `${actorEmployee.firstName} ${actorEmployee.lastName}`.trim()
      : actorUser.email;
    task.timeLogs.push({ userId: actorUser._id, userName, minutes, note });
    await task.save();
    return task.toObject();
  },

  listMeetings: async () => {
    const meetings = await Meeting.find()
      .populate('channelId', 'name')
      .populate('attendees', 'employeeCode firstName lastName designation userId')
      .populate('organizerId', 'email role')
      .sort({ startTime: 1 })
      .limit(100)
      .lean();
    return { meetings };
  },

  createMeeting: async ({ payload, actorUser }) => {
    const start = new Date(payload.startTime);
    const end = new Date(payload.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw new ApiError(400, 'Meeting endTime must be later than startTime.');
    }

    const huddleRoomId = `huddle-${Date.now().toString(36)}`;
    const meeting = await Meeting.create({
      ...payload,
      startTime: start,
      endTime: end,
      organizerId: actorUser._id,
      huddleRoomId,
    });

    if (payload.attendees && payload.attendees.length > 0) {
      const emps = await Employee.find({ _id: { $in: payload.attendees } })
        .select('userId')
        .lean();
      const recipientIds = emps
        .map((e) => e.userId)
        .filter((uid) => uid && String(uid) !== String(actorUser._id));
      await notificationService.notifyMany(recipientIds, {
        title: `Meeting Scheduled: ${payload.title}`,
        message: `Scheduled for ${start.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
        type: 'meeting_invite',
        metadata: { meetingId: meeting._id, huddleRoomId },
      });
    }

    return Meeting.findById(meeting._id)
      .populate('channelId', 'name')
      .populate('attendees', 'employeeCode firstName lastName designation userId')
      .populate('organizerId', 'email role')
      .lean();
  },

  updateMeetingStatus: async ({ id, status }) => {
    const meeting = await Meeting.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true }
    )
      .populate('channelId', 'name')
      .populate('attendees', 'employeeCode firstName lastName designation')
      .lean();
    if (!meeting) throw new ApiError(404, 'Meeting not found.');
    return meeting;
  },
};

export default collaborationService;
