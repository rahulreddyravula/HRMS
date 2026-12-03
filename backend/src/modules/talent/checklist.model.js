import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      enum: ['hr', 'it', 'security', 'manager', 'payroll'],
      default: 'hr',
    },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const checklistSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['onboarding', 'offboarding'],
      required: true,
    },
    items: {
      type: [checklistItemSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const Checklist =
  mongoose.models.Checklist || mongoose.model('Checklist', checklistSchema);

export default Checklist;
