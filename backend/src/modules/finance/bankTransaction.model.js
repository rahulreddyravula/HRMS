import mongoose from 'mongoose';

export const RECONCILIATION_STATUSES = Object.freeze([
  'unmatched',
  'matched',
  'ignored',
]);

const bankTransactionSchema = new mongoose.Schema(
  {
    transactionDate: { type: Date, required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 240 },
    reference: { type: String, trim: true, default: '', maxlength: 100 },
    amount: { type: Number, required: true },
    currency: { type: String, trim: true, uppercase: true, default: 'USD' },
    direction: { type: String, enum: ['credit', 'debit'], required: true },
    status: {
      type: String,
      enum: RECONCILIATION_STATUSES,
      default: 'unmatched',
      index: true,
    },
    matchedType: {
      type: String,
      enum: ['invoice', 'bill', 'expense', null],
      default: null,
    },
    matchedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    matchedLabel: { type: String, trim: true, default: '' },
    reconciledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reconciledAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

const BankTransaction =
  mongoose.models.BankTransaction ||
  mongoose.model('BankTransaction', bankTransactionSchema);

export default BankTransaction;
