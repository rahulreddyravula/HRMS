import mongoose from 'mongoose';

export const LEAVE_TYPES = Object.freeze([
  'Casual Leave',
  'Sick Leave',
  'Earned Leave',
]);

export const LEAVE_STATUSES = Object.freeze([
  'pending',
  'approved',
  'rejected',
  'cancelled',
]);

export const LEAVE_BALANCE_FIELD_MAP = Object.freeze({
  'Casual Leave': 'casual',
  'Sick Leave': 'sick',
  'Earned Leave': 'earned',
});

const leaveSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    leaveType: {
      type: String,
      enum: LEAVE_TYPES,
      required: true,
    },
    startDateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'startDateKey must be in YYYY-MM-DD format'],
    },
    endDateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'endDateKey must be in YYYY-MM-DD format'],
    },
    totalDays: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: [1000, 'Reason cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: LEAVE_STATUSES,
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    balanceDeducted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

leaveSchema.index({ employeeId: 1, status: 1 });

const Leave = mongoose.models.Leave || mongoose.model('Leave', leaveSchema);

export default Leave;
