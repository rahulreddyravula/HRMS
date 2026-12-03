import mongoose from 'mongoose';

export const ACCOUNT_TYPES = Object.freeze([
  'asset',
  'liability',
  'equity',
  'revenue',
  'expense',
]);

const ledgerAccountSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: ACCOUNT_TYPES, required: true },
    description: { type: String, trim: true, default: '', maxlength: 300 },
  },
  { timestamps: true, versionKey: false }
);

const LedgerAccount =
  mongoose.models.LedgerAccount || mongoose.model('LedgerAccount', ledgerAccountSchema);

export default LedgerAccount;
