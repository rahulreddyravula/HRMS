import mongoose from 'mongoose';

export const PAYSLIP_STATUSES = Object.freeze(['draft', 'processed', 'locked', 'paid']);

const payslipSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    workingDays: { type: Number, default: 22, min: 1 },
    presentDays: { type: Number, default: 0, min: 0 },
    halfDays: { type: Number, default: 0, min: 0 },
    leaveDays: { type: Number, default: 0, min: 0 },
    absentDays: { type: Number, default: 0, min: 0 },
    baseSalary: { type: Number, required: true, min: 0 },
    hra: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    overtimeMinutes: { type: Number, default: 0, min: 0 },
    overtimePay: { type: Number, default: 0, min: 0 },
    prorationFactor: { type: Number, default: 1, min: 0, max: 1 },
    taxMode: { type: String, enum: ['progressive', 'flat'], default: 'progressive' },
    grossPay: { type: Number, required: true, min: 0 },
    pfDeduction: { type: Number, default: 0, min: 0 },
    taxDeduction: { type: Number, default: 0, min: 0 },
    unpaidLeaveDeduction: { type: Number, default: 0, min: 0 },
    otherDeductions: { type: Number, default: 0, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'USD',
    },
    status: {
      type: String,
      enum: PAYSLIP_STATUSES,
      default: 'draft',
      index: true,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

payslipSchema.index({ employeeId: 1, year: 1, month: 1 }, { unique: true });

const Payslip =
  mongoose.models.Payslip || mongoose.model('Payslip', payslipSchema);

export default Payslip;
