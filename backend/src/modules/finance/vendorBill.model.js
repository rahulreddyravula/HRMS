import mongoose from 'mongoose';

export const BILL_CATEGORIES = Object.freeze([
  'cloud',
  'software',
  'contractors',
  'office',
  'utilities',
  'legal',
  'other',
]);

export const BILL_STATUSES = Object.freeze([
  'pending',
  'approved',
  'paid',
  'overdue',
  'cancelled',
]);

const vendorBillSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    vendorName: { type: String, required: true, trim: true, maxlength: 160 },
    vendorEmail: { type: String, trim: true, lowercase: true, default: '' },
    category: { type: String, enum: BILL_CATEGORIES, default: 'other' },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, trim: true, uppercase: true, default: 'USD' },
    status: { type: String, enum: BILL_STATUSES, default: 'pending', index: true },
    paidAt: { type: Date, default: null },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const VendorBill =
  mongoose.models.VendorBill || mongoose.model('VendorBill', vendorBillSchema);

export default VendorBill;
