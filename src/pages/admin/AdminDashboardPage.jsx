import { useEffect, useState } from 'react';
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
import { ClipboardCheck, ArrowUpRight, Database } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { AreaCrest } from '../../components/ui/AreaCrest';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatMonthLabel, formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

export function AdminDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    apiRequest('/api/admin/dashboard')
      .then(setData)
      .catch((err) => toast(err.message, 'error'));
  }, [toast]);

  const s = data?.stats;

  return (
    <AdminShell
      title="District Admin Dashboard"
      subtitle={
        data?.config?.currentCycleMonth
          ? `Oversight console · Active cycle ${formatMonthLabel(data.config.currentCycleMonth)}`
          : 'Central oversight for all added Area Committees'
      }
      pendingCount={s?.pendingReview || 0}
      headerActions={
        <Link
          to="/admin/evaluations"
          className="btn-civic inline-flex items-center gap-2 rounded-lg bg-[#0E2436] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#134054]"
        >
          <ClipboardCheck className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
          Review Queue ({s?.pendingReview || 0})
        </Link>
      }
    >
      {!data ? (
        <div className="py-16 text-center text-sm text-[#4B6478]">Loading central command panel…</div>
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="liquid-glass specular-edge border-t-[3px] border-t-[#0D9488] rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Pending Verification</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#B45309] tabular-nums">
                {s.pendingReview}
              </p>
              <p className="text-[11px] text-[#4B6478]">Awaiting review or revision</p>
            </div>
            <div className="liquid-glass specular-edge border-t-[3px] border-t-[#0E2436] rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">District Average</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0E2436] tabular-nums">
                {formatNumber(s.districtAverage, 1)} <span className="text-sm font-sans text-[#4B6478]">/ 100</span>
              </p>
              <p className="text-[11px] text-[#4B6478]">Across {s.areas} committees</p>
            </div>
            <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Approved Reports</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0F766E] tabular-nums">
                {s.approvedReports}
              </p>
              <p className="text-[11px] text-[#4B6478] tabular-nums">{s.rejectedReports} rejected</p>
            </div>
            <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Verified Turnout</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0E2436] tabular-nums">
                {formatNumber(s.totalParticipants)}
              </p>
              <p className="text-[11px] text-[#4B6478] flex items-center gap-1">
                <Database className="h-3 w-3" aria-hidden="true" /> {s.backupsCount} DB backups
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Live Leaderboard Summary */}
            <div className="lg:col-span-7 liquid-glass-strong specular-edge rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">
                  Current monthly standings
                </h2>
                <Link to="/admin/analytics" className="text-xs font-bold text-[#0F766E] hover:underline">
                  Full analytics
                </Link>
              </div>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyLeaderboard}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D4E8E5" vertical={false} />
                    <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#0E2436', fontWeight: 700 }} />
                    <YAxis domain={[0, 'auto']} tick={{ fontSize: 11, fill: '#4B6478' }} />
                    <Tooltip />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]} barSize={44}>
                      {data.monthlyLeaderboard.map((entry, idx) => (
                        <Cell key={entry.areaId} fill={idx === 0 ? '#FF6B57' : idx === 1 ? '#0D9488' : '#0B2E33'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pending Review Queue */}
            <div className="lg:col-span-5 liquid-glass-strong specular-edge rounded-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#CFE3E0]">
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">Review queue</h2>
                <Link to="/admin/evaluations" className="text-xs font-bold text-[#0F766E] hover:underline">
                  Open all
                </Link>
              </div>
              <div className="divide-y divide-[#CFE3E0] flex-1">
                {data.pendingReports.map((rep) => (
                  <Link
                    key={rep._id}
                    to={`/admin/evaluations?report=${rep._id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/48 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F766E]">{rep.areaId?.name}</p>
                      <p className="text-sm font-bold text-[#0E2436] truncate">{rep.title}</p>
                      <p className="text-[11px] font-mono text-[#4B6478]" translate="no">{rep.uniqueId}</p>
                    </div>
                    <StatusBadge status={rep.status} />
                  </Link>
                ))}
                {!data.pendingReports.length && (
                  <div className="p-8 text-center text-xs text-[#4B6478]">
                    All submitted reports are verified.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Ranked Area Quick Cards */}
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0E2436]">{log.action.replace(/_/g, ' ')}</span>
                      <span className="text-[10px] text-[#4B6478] tabular-nums">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-[#4B6478] mt-0.5 line-clamp-2">{log.summary}</p>
                  </div>
                ))}
                {!data.recentAudit.length && (
                  <p className="text-xs text-[#4B6478]">No audit entries yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
