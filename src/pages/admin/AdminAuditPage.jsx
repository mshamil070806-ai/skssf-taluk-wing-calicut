import { useEffect, useState } from 'react';
import { Database, Download, FileSpreadsheet } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { apiRequest, downloadFile } from '../../lib/api';
import { formatBytes, formatDateTime } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

export function AdminAuditPage() {
  const { toast } = useToast();
  const [logs, setLogs] = useState([]);
  const [backups, setBackups] = useState([]);
  const [entityType, setEntityType] = useState('all');
  const [creating, setCreating] = useState(false);

  const load = () => {
    const qs = entityType !== 'all' ? `?entityType=${encodeURIComponent(entityType)}` : '';
    Promise.all([apiRequest(`/api/admin/audit-logs${qs}`), apiRequest('/api/admin/backups')])
      .then(([l, b]) => {
        setLogs(l.logs || []);
        setBackups(b.backups || []);
      })
      .catch((err) => toast(err.message, 'error'));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType]);

  const safeDownload = async (url, filename) => {
    try {
      await downloadFile(url, filename);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const triggerBackup = async () => {
    setCreating(true);
    try {
      await apiRequest('/api/admin/backups', { method: 'POST' });
      toast('Database backup snapshot created.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminShell
      title="Audit logs & backups"
      subtitle="Immutable trail of logins, report edits, score revisions, and automated daily MongoDB snapshots"
      headerActions={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => safeDownload('/api/admin/exports/audit-csv', 'area-connect-audit-log.csv')}
            className="btn-civic inline-flex items-center gap-1.5 rounded-lg border border-[#CFE3E0] bg-white px-3.5 py-2 text-xs font-bold text-[#0E2436] hover:border-[#0D9488]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
          </button>
          <button
            type="button"
            disabled={creating}
            onClick={triggerBackup}
            className="btn-civic inline-flex items-center gap-1.5 rounded-lg bg-[#0E2436] px-4 py-2 text-xs font-bold text-white hover:bg-[#134054] disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />
            {creating ? 'Creating…' : 'Create Backup Now'}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Backups */}
        <div className="liquid-glass-strong specular-edge rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#0E2436] mb-1">
            Automated &amp; manual database snapshots
          </h2>
          <p className="text-xs text-[#4B6478] mb-4">
            Scheduled cron runs automatically daily at 02:00 AM server time.
          </p>
          <div className="space-y-2">
            {backups.map((b) => (
              <div key={b._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#CFE3E0] bg-white/48 px-4 py-3 text-xs">
                <div>
                  <p className="font-mono font-bold text-[#0E2436]" translate="no">{b.filename}</p>
                  <p className="text-[#4B6478] tabular-nums">
                    {b.totalDocs} documents · {b.collectionsCount} collections · {formatBytes(b.sizeBytes)} · {formatDateTime(b.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => safeDownload(`/api/admin/backups/${b.filename}/download`, b.filename)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#0E2436] bg-white px-3 py-1.5 font-bold text-[#0E2436] hover:bg-[#0E2436] hover:text-white"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download JSON
                </button>
              </div>
            ))}
            {!backups.length && (
              <p className="text-xs text-[#4B6478]">No snapshots created yet. Click “Create Backup Now” to generate your first archive.</p>
            )}
          </div>
        </div>

        {/* Audit Trail */}
        <div className="liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-[#CFE3E0] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#0E2436]">Immutable audit ledger ({logs.length})</h2>
            <select
              aria-label="Filter audit logs by type"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="liquid-input rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0E2436]"
            >
              <option value="all">All Events</option>
              <option value="ActivityReport">Reports</option>
              <option value="ScoreEntry">Scores</option>
              <option value="Area">Committees</option>
              <option value="User">Users</option>
              <option value="Announcement">Announcements</option>
              <option value="EvaluationConfig">Settings</option>
              <option value="Backup">Backups</option>
            </select>
          </div>
          {/* Mobile Audit Cards */}
          <div className="divide-y divide-[#CFE3E0] md:hidden">
            {logs.map((l) => (
              <div key={l._id} className="p-4 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-[#0F766E]" translate="no">{l.action}</span>
                  <span className="text-[10px] text-[#4B6478] tabular-nums">{formatDateTime(l.createdAt)}</span>
                </div>
                <p className="text-[#0E2436] font-medium">{l.summary}</p>
                <p className="text-[10px] text-[#4B6478]">{l.actorName} ({l.actorRole})</p>
              </div>
            ))}
            {!logs.length && (
              <p className="p-6 text-center text-xs text-[#4B6478]">No audit entries match this filter.</p>
            )}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0E2436] text-white/90 font-semibold">
                  <th className="py-3 pl-5 pr-3">Timestamp</th>
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 pr-5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CFE3E0]">
                {logs.map((l) => (
                  <tr key={l._id} className="hover:bg-white/60 transition-colors">
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap text-[#4B6478] tabular-nums">{formatDateTime(l.createdAt)}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <strong className="text-[#0E2436]">{l.actorName}</strong>
                      <span className="block text-[10px] uppercase text-[#0F766E]">{l.actorRole}</span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-[#10283B]" translate="no">{l.action}</td>
                    <td className="py-3 pr-5 text-[#2E495C]">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
