import mongoose from 'mongoose';

export const REVIEW_STATUSES = Object.freeze(['draft', 'submitted', 'finalized']);

const performanceReviewSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    period: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    selfRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    managerRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    finalRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    strengths: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    improvements: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    status: {
      type: String,
      enum: REVIEW_STATUSES,
      default: 'draft',
      index: true,
    },
    finalizedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

performanceReviewSchema.index({ employeeId: 1, period: 1 }, { unique: true });

const PerformanceReview =
  mongoose.models.PerformanceReview ||
  mongoose.model('PerformanceReview', performanceReviewSchema);

export default PerformanceReview;
