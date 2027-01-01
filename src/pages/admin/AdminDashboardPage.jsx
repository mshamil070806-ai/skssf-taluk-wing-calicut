import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { ClipboardCheck, ArrowUpRight, Send, ChevronRight, FileText } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { AreaCrest } from '../../components/ui/AreaCrest';
import { useLiveData } from '../../lib/useLiveData';
import { assetUrl } from '../../lib/api';
import { formatDateTime, formatMonthLabel, formatNumber } from '../../lib/format';

export function AdminDashboardPage() {
  const { data, error, refresh } = useLiveData('/api/admin/dashboard', 15000);
  const s = data?.stats;
  const showStandings = data?.monthlyLeaderboard.some(row => row.score > 0);

  return (
    <AdminShell
      title="Admin dashboard"
      subtitle={data && formatMonthLabel(data.config.currentCycleMonth)}
      pendingCount={s?.pendingReview}
      headerActions={
        <Link to="/admin/announcements?tab=send" aria-label="Send notification" title="Send notification"
          className="liquid-btn-coral inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold">
          <Send size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Send notification</span>
        </Link>
      }
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-800">
          {error} <button type="button" onClick={refresh} className="font-bold underline">Retry</button>
        </p>
      )}
      {!data ? (
        !error && <p role="status" className="py-16 text-center text-sm text-muted">Loading dashboard…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-y-4 rounded-2xl border border-[#dde6e2] bg-white py-5 sm:grid-cols-4">
            {[
              ['submitted', 'Awaiting review', s.pendingReview],
              ['revision_requested', 'Awaiting changes', s.awaitingRevision],
              ['approved', 'Approved', s.approvedReports],
              ['rejected', 'Rejected', s.rejectedReports],
            ].map(([status, label, count]) => (
              <Link key={status} to={'/admin/evaluations?status=' + status}
                className="group border-[#dde6e2] px-5 even:border-l sm:not-first:border-l">
                <p className="text-sm font-medium text-muted group-hover:underline">{label}</p>
                <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-pine">{count}</p>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className={'liquid-glass-strong overflow-hidden rounded-2xl ' + (showStandings ? 'lg:col-span-6' : 'lg:col-span-12')}>
              <div className="flex items-center justify-between gap-3 border-b border-[#dde6e2] px-5 py-4">
                <h2 className="font-display text-xl font-semibold text-pine">Review queue</h2>
                <Link to="/admin/evaluations" className="inline-flex items-center gap-1 text-sm font-bold text-leaf hover:underline">
                  Review reports <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-[#dde6e2]">
                {data.pendingReports.map((rep) => {
                  const photo = rep.evidence?.find(file => file.mediaType === 'image');
                  return (
                    <Link key={rep._id} to={'/admin/evaluations?report=' + rep._id}
                      className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#f0f6f2]">
                      {photo ? (
                        <img className="h-12 w-12 shrink-0 rounded-lg object-cover" src={assetUrl(photo.url)} alt="" />
                      ) : (
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#eef6f0] text-leaf">
                          <FileText size={20} aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm text-pine">{rep.title}</strong>
                        <span className="block truncate text-sm">{rep.submittedBy?.name || 'Deleted account'}{rep.areaId && ' · ' + rep.areaId.name}</span>
                        <span className="block truncate text-xs text-muted">{formatDateTime(rep.submittedAt)}</span>
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-leaf" aria-hidden="true" />
                    </Link>
                  );
                })}
                {!data.pendingReports.length && (
                  <div className="py-12 text-center text-sm text-muted">
                    <ClipboardCheck size={30} className="mx-auto mb-3 text-leaf" aria-hidden="true" />
                    <p className="font-semibold text-pine">No reports awaiting review</p>
                    <p className="mt-1">New submissions will appear here.</p>
                  </div>
                )}
              </div>
            </section>
            {showStandings && (
              <div className="min-w-0 lg:col-span-6 liquid-glass-strong specular-edge rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold text-[#0E2436]">
                    Committee standings
                  </h2>
                  <Link to="/admin/analytics" className="text-xs font-bold text-[#0F766E] hover:underline">
                    Full analytics
                  </Link>
                </div>
                <p className="mb-4 text-xs text-muted">Average score across {s.areas} {s.areas === 1 ? 'committee' : 'committees'} · {formatNumber(s.districtAverage, 1)}</p>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthlyLeaderboard}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#D4E8E5" vertical={false} />
                      <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#0E2436', fontWeight: 700 }} />
                      <YAxis domain={[0, 'auto']} tick={{ fontSize: 11, fill: '#4B6478' }} />
                      <Tooltip />
                      <Bar dataKey="score" radius={[6, 6, 0, 0]} barSize={44}>
                        {data.monthlyLeaderboard.map((entry, idx) => (
                          <Cell key={entry.areaId} fill={idx === 0 ? '#08765d' : idx === 1 ? '#3d907e' : '#8ab7a7'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Committee rankings */}
            <div className="lg:col-span-7 liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#CFE3E0]">
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">Area committees</h2>
                <Link to="/admin/areas" className="text-xs font-bold text-[#0F766E] hover:underline">
                  Manage areas
                </Link>
              </div>
              <div className="divide-y divide-[#CFE3E0]">
                {data.monthlyLeaderboard.map((a) => (
                  <div key={a.areaId} className="px-6 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-display text-base font-semibold text-[#0F766E] w-7 tabular-nums shrink-0">
                        {a.rank ? `#${a.rank}` : '—'}
                      </span>
                      <AreaCrest code={a.code} logoUrl={a.logoUrl} rank={a.rank} size={34} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E2436] truncate">{a.name}</p>
                        <p className="text-[11px] text-[#4B6478] truncate">{a.coordinatorName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-display text-lg font-semibold text-[#0E2436] tabular-nums">
                        {formatNumber(a.score, 1)}
                      </span>
                      <Link to={`/areas/${a.slug}`} aria-label={`Inspect ${a.name}`} className="text-[#4B6478] hover:text-[#0E2436]">
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ))}
                {!data.monthlyLeaderboard.length && (
                  <div className="px-6 py-8 text-center text-xs text-[#4B6478]">
                    No committees added yet.
                  </div>
                )}
              </div>
            </div>

            {/* Recent Audit Log */}
            <div className="lg:col-span-5 liquid-glass-strong specular-edge rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">Recent audit trail</h2>
                <Link to="/admin/audit" className="text-xs font-bold text-[#0F766E] hover:underline">
                  Full log
                </Link>
              </div>
              <div className="space-y-3">
                {data.recentAudit.slice(0, 6).map((log) => (
                  <div key={log._id} className="border-b border-[#E6F3F1] pb-2.5 last:border-0 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0E2436] capitalize">{log.action.replace(/_/g, ' ').toLowerCase()}</span>
                      <span className="text-[10px] text-[#4B6478] tabular-nums">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-[#4B6478] mt-0.5 line-clamp-2 wrap-anywhere">{log.summary}</p>
                  </div>
                ))}
                {!data.recentAudit.length && (
                  <p className="text-xs text-[#4B6478]">No audit entries yet.</p>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-3 text-xs text-muted">
            <span>{formatNumber(s.totalParticipants)} participants in approved reports</span>
            <Link className="font-semibold text-leaf hover:underline" to="/admin/audit">
              {s.backupsCount} database {s.backupsCount === 1 ? 'backup' : 'backups'}
            </Link>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
