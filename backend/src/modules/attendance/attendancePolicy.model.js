import mongoose from 'mongoose';

const attendancePolicySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    geofenceEnabled: {
      type: Boolean,
      default: false,
    },
    officeLatitude: {
      type: Number,
      default: 0,
    },
    officeLongitude: {
      type: Number,
      default: 0,
    },
    radiusMeters: {
      type: Number,
      default: 500,
      min: 50,
      max: 50000,
    },
    ipAllowlist: {
      type: [String],
      default: [],
    },
    standardDailyMinutes: {
      type: Number,
      default: 480,
      min: 60,
      max: 960,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true, versionKey: false }
);

const AttendancePolicy =
  mongoose.models.AttendancePolicy ||
  mongoose.model('AttendancePolicy', attendancePolicySchema);

export default AttendancePolicy;
