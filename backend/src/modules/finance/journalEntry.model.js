import mongoose from 'mongoose';

const journalLineSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LedgerAccount',
      required: true,
    },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const journalEntrySchema = new mongoose.Schema(
  {
    entryDate: { type: Date, required: true },
    reference: { type: String, trim: true, default: '', maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 300 },
    lines: {
      type: [journalLineSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2,
        message: 'Journal entry must contain at least two lines',
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

const JournalEntry =
  mongoose.models.JournalEntry || mongoose.model('JournalEntry', journalEntrySchema);

export default JournalEntry;
