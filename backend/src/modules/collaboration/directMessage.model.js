import mongoose from 'mongoose';

const directMessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    readAt: {
      type: Date,
      default: null,
    },
    attachments: [
      {
        documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentFile' },
        fileName: { type: String, trim: true },
        mimeType: { type: String, trim: true },
        sizeBytes: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true, versionKey: false }
);

directMessageSchema.index({ senderId: 1, recipientId: 1, createdAt: 1 });

const DirectMessage =
  mongoose.models.DirectMessage ||
  mongoose.model('DirectMessage', directMessageSchema);

export default DirectMessage;
