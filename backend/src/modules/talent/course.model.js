import mongoose from 'mongoose';

export const COURSE_CATEGORIES = Object.freeze([
  'security',
  'compliance',
  'technical',
  'leadership',
  'onboarding',
]);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: COURSE_CATEGORIES, default: 'compliance' },
    durationMinutes: { type: Number, default: 60, min: 5 },
    isMandatory: { type: Boolean, default: false },
    validityDays: { type: Number, default: 365, min: 0 },
    description: { type: String, trim: true, default: '', maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const Course = mongoose.models.Course || mongoose.model('Course', courseSchema);

export default Course;
