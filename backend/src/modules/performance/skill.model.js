import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    skillName: { type: String, required: true, trim: true, maxlength: 80 },
    category: {
      type: String,
      enum: ['technical', 'leadership', 'domain', 'communication', 'tools'],
      default: 'technical',
    },
    proficiency: { type: Number, required: true, min: 1, max: 5 },
    targetProficiency: { type: Number, default: 5, min: 1, max: 5 },
    certified: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

skillSchema.index({ employeeId: 1, skillName: 1 }, { unique: true });

const Skill = mongoose.models.Skill || mongoose.model('Skill', skillSchema);

export default Skill;
