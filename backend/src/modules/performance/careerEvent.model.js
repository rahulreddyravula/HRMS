import mongoose from 'mongoose';

const careerEventSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['hired', 'promotion', 'transfer', 'salary_revision', 'award'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    details: { type: String, trim: true, default: '', maxlength: 500 },
    effectiveDate: { type: Date, required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const CareerEvent =
  mongoose.models.CareerEvent || mongoose.model('CareerEvent', careerEventSchema);

export default CareerEvent;
