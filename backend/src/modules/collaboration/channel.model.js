import mongoose from 'mongoose';

export const CHANNEL_TYPES = Object.freeze([
  'general',
  'department',
  'project',
  'announcement',
]);

const channelSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    type: {
      type: String,
      enum: CHANNEL_TYPES,
      default: 'general',
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Channel = mongoose.models.Channel || mongoose.model('Channel', channelSchema);

export default Channel;
