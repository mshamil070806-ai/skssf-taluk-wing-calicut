import mongoose from 'mongoose';

const scoreHistoryItemSchema = new mongoose.Schema(
  {
    previousPoints: { type: Number, required: true },
    newPoints: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedByName: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const scoreEntrySchema = new mongoose.Schema(
  {
    reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'ActivityReport', required: true, index: true },
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Area', required: true, index: true },
    criterionKey: { type: String, required: true, index: true },
    maxPoints: { type: Number, required: true, min: 1 },
    pointsAwarded: { type: Number, required: true, min: 0 },
    month: { type: String, required: true, index: true }, // YYYY-MM
    year: { type: Number, required: true, index: true },
    quarter: { type: String, required: true, index: true }, // YYYY-Q1..Q4
    awardedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    awardedByName: { type: String, default: '' },
    comment: { type: String, default: '', trim: true },
    history: { type: [scoreHistoryItemSchema], default: [] },
  },
  { timestamps: true }
);

// Prevent duplicate scoring for the same report + criterion combination at the DB level
scoreEntrySchema.index({ reportId: 1, criterionKey: 1 }, { unique: true });
scoreEntrySchema.index({ areaId: 1, month: 1, criterionKey: 1 });

export const ScoreEntry = mongoose.model('ScoreEntry', scoreEntrySchema);
