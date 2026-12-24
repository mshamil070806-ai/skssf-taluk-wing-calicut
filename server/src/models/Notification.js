import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientRole: { type: String, enum: ['all', 'admin', 'area'], default: 'area', index: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    announcementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Announcement', default: null },
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Area', default: null, index: true },
    type: {
      type: String,
      enum: ['submitted', 'approved', 'rejected', 'revision', 'scored', 'deadline', 'ranking', 'announcement', 'help'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, default: '' },
    readBy: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
