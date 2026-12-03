import mongoose from 'mongoose';

const burnoutSnapshotSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    monthKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}$/, 'monthKey must be YYYY-MM'],
      index: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    riskLevel: {
      type: String,
      enum: ['low', 'moderate', 'high', 'critical'],
      default: 'low',
    },
    attritionRiskScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    overtimeDays: { type: Number, default: 0, min: 0 },
    lateDays: { type: Number, default: 0, min: 0 },
    maxStreak: { type: Number, default: 0, min: 0 },
    openUrgentTasks: { type: Number, default: 0, min: 0 },
    capturedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

burnoutSnapshotSchema.index({ employeeId: 1, monthKey: 1 }, { unique: true });

const BurnoutSnapshot =
  mongoose.models.BurnoutSnapshot ||
  mongoose.model('BurnoutSnapshot', burnoutSnapshotSchema);

export default BurnoutSnapshot;
