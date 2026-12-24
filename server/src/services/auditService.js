import { AuditLog } from '../models/AuditLog.js';

export async function logAudit({
  actor,
  action,
  entityType,
  entityId = '',
  summary,
  before = null,
  after = null,
  ip = '',
}) {
  try {
    await AuditLog.create({
      actorId: actor?._id || actor?.id || null,
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'system',
      action,
      entityType,
      entityId: String(entityId || ''),
      summary,
      before,
      after,
      ip,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write entry:', err.message);
  }
}
