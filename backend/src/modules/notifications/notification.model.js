import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = Object.freeze([
  'leave_submitted',
  'leave_approved',
  'leave_rejected',
  'leave_cancelled',
  'employee_created',
  'account_updated',
  'payroll_paid',
  'expense_reviewed',
  'task_assigned',
  'wellness_nudge',
  'review_finalized',
  'announcement',
  'mention',
  'direct_message',
  'channel_message',
  'meeting_invite',
  'system',
]);

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: 'system',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });

const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

export default Notification;
