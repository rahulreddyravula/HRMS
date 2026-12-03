import mongoose from 'mongoose';

export const INVOICE_STATUSES = Object.freeze([
  'draft',
  'sent',
  'paid',
  'overdue',
  'cancelled',
]);

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    clientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    clientEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    issueDate: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    items: {
      type: [invoiceItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Invoice must contain at least one line item',
      },
    },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
    subtotal: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'USD',
    },
    status: {
      type: String,
      enum: INVOICE_STATUSES,
      default: 'draft',
      index: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    paymentToken: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    paymentGateway: {
      type: String,
      enum: ['stripe', 'razorpay', 'manual'],
      default: 'manual',
    },
    paymentReference: {
      type: String,
      trim: true,
      default: '',
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
    recurrenceInterval: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly', 'none'],
      default: 'none',
    },
    nextRunDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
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

const Invoice = mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);

export default Invoice;
