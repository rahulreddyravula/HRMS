import mongoose from 'mongoose';

export const GOAL_CATEGORIES = Object.freeze([
  'delivery',
  'quality',
  'leadership',
  'learning',
  'operations',
]);

export const GOAL_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'at_risk',
  'completed',
]);

const goalSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    createdBy: {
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
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      enum: GOAL_CATEGORIES,
      default: 'delivery',
    },
    period: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    targetValue: {
      type: Number,
      default: 100,
      min: 1,
    },
    currentValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '%',
    },
    progressPct: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: 'not_started',
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Goal = mongoose.models.Goal || mongoose.model('Goal', goalSchema);

export default Goal;
