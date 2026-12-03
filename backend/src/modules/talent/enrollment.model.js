import mongoose from 'mongoose';

export const ENROLLMENT_STATUSES = Object.freeze([
  'assigned',
  'in_progress',
  'completed',
  'expired',
]);

const enrollmentSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    status: { type: String, enum: ENROLLMENT_STATUSES, default: 'assigned' },
    progressPct: { type: Number, default: 0, min: 0, max: 100 },
    assignedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    certificateRef: { type: String, trim: true, default: '', maxlength: 120 },
  },
  { timestamps: true, versionKey: false }
);

enrollmentSchema.index({ courseId: 1, employeeId: 1 }, { unique: true });

const Enrollment =
  mongoose.models.Enrollment || mongoose.model('Enrollment', enrollmentSchema);

export default Enrollment;
