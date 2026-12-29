import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import cron from 'node-cron';
import { env } from '../config/env.js';
import { BackupRecord } from '../models/BackupRecord.js';
import { logAudit } from './auditService.js';

fs.mkdirSync(env.backupsDir, { recursive: true });

export async function createDatabaseBackup({ trigger = 'manual', actor = null } = {}) {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected.');

  const collections = await db.listCollections().toArray();
  const payload = {
    app: 'SKSSF TWALABA WING CALICUT',
    exportedAt: new Date().toISOString(),
    trigger,
    collections: {},
  };

  let totalDocs = 0;
  for (const col of collections) {
    if (col.name.startsWith('system.')) continue;
    const docs = await db.collection(col.name).find({}).toArray();
    payload.collections[col.name] = docs;
    totalDocs += docs.length;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `area-connect-backup-${stamp}.json`;
  const fullPath = path.join(env.backupsDir, filename);
  const serialized = JSON.stringify(payload, null, 2);
  fs.writeFileSync(fullPath, serialized, 'utf-8');

  const sizeBytes = Buffer.byteLength(serialized, 'utf-8');
  const record = await BackupRecord.create({
    filename,
    sizeBytes,
    collectionsCount: Object.keys(payload.collections).length,
    totalDocs,
    trigger,
    createdByName: actor?.name || 'System Scheduler',
  });

  await logAudit({
    actor,
    action: 'BACKUP_CREATED',
    entityType: 'Backup',
    entityId: record._id,
    summary: `Database snapshot ${filename} created (${totalDocs} documents, ${(sizeBytes / 1024).toFixed(1)} KB).`,
  });

  return record;
}

export function startBackupScheduler() {
  // Runs daily at 02:00 AM server time
  cron.schedule('0 2 * * *', async () => {
    try {
      await createDatabaseBackup({ trigger: 'scheduled' });
      console.log('[Backup] Scheduled snapshot completed.');
    } catch (err) {
      console.error('[Backup] Scheduled snapshot failed:', err.message);
    }
  });
}
