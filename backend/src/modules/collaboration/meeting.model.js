import mongoose from 'mongoose';

export const MEETING_TYPES = Object.freeze([
  'standup',
  'one_on_one',
  'interview',
  'all_hands',
  'project',
]);

export const MEETING_STATUSES = Object.freeze([
  'scheduled',
  'completed',
  'cancelled',
]);

const meetingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, default: '', maxlength: 1000 },
    meetingType: { type: String, enum: MEETING_TYPES, default: 'project' },
    channelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Channel',
      default: null,
    },
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    attendees: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Employee',
      },
    ],
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    huddleRoomId: { type: String, trim: true, default: '' },
    status: { type: String, enum: MEETING_STATUSES, default: 'scheduled' },
  },
  { timestamps: true, versionKey: false }
);

const Meeting = mongoose.models.Meeting || mongoose.model('Meeting', meetingSchema);

export default Meeting;
