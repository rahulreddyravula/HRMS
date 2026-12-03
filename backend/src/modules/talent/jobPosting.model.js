import mongoose from 'mongoose';

export const JOB_STATUSES = Object.freeze(['open', 'paused', 'closed']);
export const EMPLOYMENT_TYPES = Object.freeze([
  'full_time',
  'part_time',
  'contract',
  'internship',
]);

const jobPostingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    location: { type: String, trim: true, default: 'Remote / Hybrid', maxlength: 120 },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: 'full_time' },
    openings: { type: Number, default: 1, min: 1 },
    salaryRange: { type: String, trim: true, default: '', maxlength: 80 },
    description: { type: String, trim: true, default: '', maxlength: 2000 },
    status: { type: String, enum: JOB_STATUSES, default: 'open', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const JobPosting =
  mongoose.models.JobPosting || mongoose.model('JobPosting', jobPostingSchema);

export default JobPosting;
