import mongoose from 'mongoose';

const evidenceSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, default: 0 },
    url: { type: String, required: true },
    mediaType: { type: String, enum: ['image', 'video', 'pdf'], required: true },
    caption: { type: String, default: '' },
    driver: { type: String, default: 'local' },
  },
  { _id: false }
);

const editHistorySchema = new mongoose.Schema(
  {
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    editedByName: { type: String, default: '' },
    note: { type: String, default: '' },
    editedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const activityReportSchema = new mongoose.Schema(
  {
    uniqueId: { type: String, required: true, unique: true, index: true },
    // Independent members submit directly. A null committee is never an access group.
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Area', default: null, index: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    submittedByAdmin: { type: Boolean, immutable: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    titleMl: { type: String, default: '', trim: true, maxlength: 220 },
    categoryKey: {
      type: String,
      required: true,
      index: true,
    },
    eventDate: { type: Date, required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    year: { type: Number, required: true, index: true },
    quarter: { type: String, required: true, index: true }, // YYYY-Q1..Q4
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    impactSummary: { type: String, default: '', trim: true, maxlength: 1200 },
    participationCount: { type: Number, required: true, min: 0 },
    organizers: { type: String, required: true, trim: true, maxlength: 400 },
    venue: { type: String, required: true, trim: true, maxlength: 300 },
    evidence: { type: [evidenceSchema], default: [] },
    submittedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['submitted', 'revision_requested', 'approved', 'rejected'],
      default: 'submitted',
      index: true,
    },
    adminFeedback: { type: String, default: '', trim: true },
    rejectionReason: { type: String, default: '', trim: true },
    revisionNotes: { type: String, default: '', trim: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedByName: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    totalAwardedScore: { type: Number, default: 0, min: 0 },
    isBestActivityOfMonth: { type: Boolean, default: false },
    bestActivityMonth: { type: String, default: null },
    votesCount: { type: Number, default: 0, min: 0, index: true },
    voters: { type: [String], default: [] },
    editHistory: { type: [editHistorySchema], default: [] },
  },
  { timestamps: true }
);

activityReportSchema.index({ areaId: 1, month: 1, status: 1 });
activityReportSchema.index({ status: 1, eventDate: -1 });
activityReportSchema.index({ submittedBy: 1, submittedAt: -1 });
activityReportSchema.index({ 'evidence.filename': 1 });

export const ActivityReport = mongoose.model('ActivityReport', activityReportSchema);
