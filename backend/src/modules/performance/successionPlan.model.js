import mongoose from 'mongoose';

export const READINESS_LEVELS = Object.freeze([
  'ready_now',
  'ready_1_year',
  'ready_2_years',
  'developing',
]);

export const RETENTION_RISKS = Object.freeze(['low', 'medium', 'high']);

const successionPlanSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      unique: true,
      index: true,
    },
    targetRole: { type: String, required: true, trim: true, maxlength: 140 },
    performanceScore: { type: Number, required: true, min: 1, max: 3 },
    potentialScore: { type: Number, required: true, min: 1, max: 3 },
    nineBoxLabel: { type: String, required: true, trim: true },
    readiness: { type: String, enum: READINESS_LEVELS, default: 'ready_1_year' },
    retentionRisk: { type: String, enum: RETENTION_RISKS, default: 'low' },
    mentorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    notes: { type: String, trim: true, default: '', maxlength: 600 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const SuccessionPlan =
  mongoose.models.SuccessionPlan ||
  mongoose.model('SuccessionPlan', successionPlanSchema);

export default SuccessionPlan;
