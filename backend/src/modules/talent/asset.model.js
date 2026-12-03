import mongoose from 'mongoose';

export const ASSET_CATEGORIES = Object.freeze([
  'laptop',
  'monitor',
  'phone',
  'badge',
  'license',
  'other',
]);

export const ASSET_STATUSES = Object.freeze([
  'available',
  'assigned',
  'maintenance',
  'retired',
]);

const assetSchema = new mongoose.Schema(
  {
    assetTag: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: ASSET_CATEGORIES, default: 'laptop' },
    serialNumber: { type: String, trim: true, default: '', maxlength: 80 },
    purchaseValue: { type: Number, default: 0, min: 0 },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },
    assignedAt: { type: Date, default: null },
    status: { type: String, enum: ASSET_STATUSES, default: 'available', index: true },
    notes: { type: String, trim: true, default: '', maxlength: 400 },
  },
  { timestamps: true, versionKey: false }
);

const Asset = mongoose.models.Asset || mongoose.model('Asset', assetSchema);

export default Asset;
