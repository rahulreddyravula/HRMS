import mongoose from 'mongoose';

export const HOLIDAY_TYPES = Object.freeze(['public', 'company', 'optional']);

const holidaySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    dateKey: {
      type: String,
      required: true,
      unique: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be in YYYY-MM-DD format'],
    },
    type: {
      type: String,
      enum: HOLIDAY_TYPES,
      default: 'public',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Holiday = mongoose.models.Holiday || mongoose.model('Holiday', holidaySchema);

export default Holiday;
