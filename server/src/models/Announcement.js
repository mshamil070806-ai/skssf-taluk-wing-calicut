import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    titleMl: { type: String, default: '', trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    pinned: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    deadlineDate: { type: Date, default: null },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    authorName: { type: String, default: 'District Admin' },
  },
  { timestamps: true }
);

announcementSchema.index({ pinned: -1, createdAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
