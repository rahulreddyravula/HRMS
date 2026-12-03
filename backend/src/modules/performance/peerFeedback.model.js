import mongoose from 'mongoose';

const peerFeedbackSchema = new mongoose.Schema(
  {
    fromEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    toEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    relationship: {
      type: String,
      enum: ['peer', 'mentor', 'cross_team', 'direct_report'],
      default: 'peer',
    },
    period: { type: String, required: true, trim: true, maxlength: 40 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    strengths: { type: String, required: true, trim: true, maxlength: 1500 },
    growthAreas: { type: String, trim: true, default: '', maxlength: 1500 },
  },
  { timestamps: true, versionKey: false }
);

const PeerFeedback =
  mongoose.models.PeerFeedback || mongoose.model('PeerFeedback', peerFeedbackSchema);

export default PeerFeedback;
