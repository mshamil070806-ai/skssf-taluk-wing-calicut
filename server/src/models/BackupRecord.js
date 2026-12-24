import mongoose from 'mongoose';

const backupRecordSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, unique: true },
    sizeBytes: { type: Number, required: true },
    collectionsCount: { type: Number, required: true },
    totalDocs: { type: Number, required: true },
    trigger: { type: String, enum: ['manual', 'scheduled'], default: 'manual' },
    createdByName: { type: String, default: 'System Scheduler' },
  },
  { timestamps: true }
);

backupRecordSchema.index({ createdAt: -1 });

export const BackupRecord = mongoose.model('BackupRecord', backupRecordSchema);
