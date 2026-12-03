import mongoose from 'mongoose';

export const TASK_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'urgent']);
export const TASK_STATUSES = Object.freeze([
  'todo',
  'in_progress',
  'in_review',
  'done',
]);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    channelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Channel',
      default: null,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'todo',
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    subtasks: [
      {
        title: { type: String, required: true, trim: true, maxlength: 160 },
        completed: { type: Boolean, default: false },
      },
    ],
    comments: [
      {
        authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        authorName: { type: String, trim: true, default: 'Teammate' },
        text: { type: String, required: true, trim: true, maxlength: 1000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    timeLogs: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        userName: { type: String, trim: true, default: 'Teammate' },
        minutes: { type: Number, required: true, min: 1 },
        note: { type: String, trim: true, default: '', maxlength: 200 },
        loggedAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);

export default Task;
