import mongoose from 'mongoose';

export const DOCUMENT_CATEGORIES = Object.freeze([
  'avatar',
  'receipt',
  'contract',
  'certificate',
  'resume',
  'attachment',
  'other',
]);

export const STORAGE_PROVIDERS = Object.freeze(['mongodb', 's3']);

const documentSchema = new mongoose.Schema(
  {
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: 'other',
    },
    storageProvider: {
      type: String,
      enum: STORAGE_PROVIDERS,
      default: 'mongodb',
    },
    storageKey: {
      type: String,
      default: null,
    },
    bucket: {
      type: String,
      default: null,
    },
    contentBase64: {
      type: String,
      required: false,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const DocumentFile =
  mongoose.models.DocumentFile || mongoose.model('DocumentFile', documentSchema);

export default DocumentFile;
