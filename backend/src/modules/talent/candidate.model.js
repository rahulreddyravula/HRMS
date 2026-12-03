import mongoose from 'mongoose';

export const CANDIDATE_STAGES = Object.freeze([
  'applied',
  'screening',
  'interview',
  'offer',
  'hired',
  'rejected',
]);

const candidateSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobPosting',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '', maxlength: 30 },
    stage: { type: String, enum: CANDIDATE_STAGES, default: 'applied', index: true },
    rating: { type: Number, min: 1, max: 5, default: 3 },
    interviewDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    resumeUrl: { type: String, trim: true, default: '', maxlength: 500 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const Candidate =
  mongoose.models.Candidate || mongoose.model('Candidate', candidateSchema);

export default Candidate;
