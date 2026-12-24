import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { FilePlus2, ArrowUpRight, Megaphone, Bell } from 'lucide-react';
import { AreaShell } from './AreaShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { AreaCrest } from '../../components/ui/AreaCrest';
import { apiRequest } from '../../lib/api';
import { formatDate, formatMonthLabel, formatMonthShort, formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

export function AreaDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    apiRequest('/api/area/dashboard')
      .then(setData)
      .catch((err) => toast(err.message, 'error'));
  }, [toast]);

  const area = data?.area;
  const s = data?.summary;

  return (
    <AreaShell
      title={area?.name || 'Area Dashboard'}
      subtitle={
        data?.config?.currentCycleMonth
          ? `Cycle: ${formatMonthLabel(data.config.currentCycleMonth)} · Submissions due by day ${data.config.submissionDeadlineDay}`
          : 'Track reports, scores, and committee milestones'
      }
      unreadCount={data?.unreadCount || 0}
      headerActions={
        <Link
          to="/area/submit"
          className="btn-civic inline-flex items-center gap-2 rounded-lg bg-[#0E2436] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#134054]"
        >
          <FilePlus2 className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
          Submit Activity Report
        </Link>
      }
    >
      {!data ? (
        <div className="py-16 text-center text-sm text-[#4B6478]">Loading committee workspace…</div>
      ) : (
        <div className="space-y-6">
          {/* Revision alert */}
          {s.counts.revision_requested > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCD34D] bg-[#FEF3C7]/70 px-5 py-3.5 text-sm text-[#92400E]">
              <span>
                <strong>{s.counts.revision_requested}</strong> report
                {s.counts.revision_requested > 1 ? 's require' : ' requires'} revision based on District Admin feedback.
              </span>
              <Link to="/area/reports" className="font-bold underline">
                Review &amp; resubmit
              </Link>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="liquid-glass specular-edge border-t-[3px] border-t-[#0D9488] rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Current Rank</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0E2436] tabular-nums">
                {s.currentRank ? `#${s.currentRank}` : 'Unranked'}{' '}
                <span className="text-sm font-sans text-[#4B6478]">of {s.totalAreas}</span>
              </p>
            </div>
            <div className="liquid-glass specular-edge border-t-[3px] border-t-[#0E2436] rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Total Marks</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0E2436] tabular-nums">
                {formatNumber(s.overallScore || s.monthlyScore, 1)} <span className="text-xs font-sans text-[#0F766E]">pts</span>
              </p>
            </div>
            <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Approved Reports</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0F766E] tabular-nums">
                {s.counts.approved}
              </p>
              <p className="text-[11px] text-[#4B6478] tabular-nums">
                {s.counts.submitted} pending · {s.counts.rejected} rejected
              </p>
            </div>
            <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#4B6478]">Citizen Reach</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#0E2436] tabular-nums">
                {formatNumber(s.approvedParticipants)}
              </p>
              <p className="text-[11px] text-[#4B6478] tabular-nums">
                Target: {formatNumber(area?.annualTargets?.participants || 1800)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Trend Chart */}
            <div className="lg:col-span-7 liquid-glass-strong specular-edge rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#0E2436]">
                    Score progression
                  </h2>
                  <p className="text-xs text-[#4B6478]">Total marks awarded per month</p>
                </div>
                <Link to="/area/scores" className="text-xs font-bold text-[#0F766E] hover:underline">
                  Breakdown
                </Link>
              </div>
              <div className="mt-5 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={(data.scoreHistory || []).map((h) => ({ ...h, label: formatMonthShort(h.month) }))}
                  >
                    <defs>
                      <linearGradient id="areaDashGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0D9488" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#0E2436" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D4E8E5" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4B6478' }} />
                    <YAxis domain={[0, 'auto']} tick={{ fontSize: 12, fill: '#4B6478' }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="score" stroke="#0E2436" strokeWidth={2.5} fill="url(#areaDashGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Committee Card + Annual Targets */}
            <div className="lg:col-span-5 liquid-glass-strong specular-edge rounded-2xl p-6 space-y-5">
              <div className="flex items-center gap-3">
                <AreaCrest
                  code={area?.code}
                  logoUrl={area?.logoUrl}
                  rank={s.currentRank}
                  size={48}
                />
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold text-[#0E2436] truncate">
                    {area?.name}
                  </p>
                  <p className="font-ml text-xs text-[#4B6478] truncate">{area?.nameMl}</p>
                </div>
              </div>

              <div className="space-y-4 border-t border-[#CFE3E0] pt-4">
                {[
                  { label: 'Annual Activities Target', done: s.counts.approved, max: area?.annualTargets?.activities || 24 },
                  { label: 'Annual Participation Target', done: s.approvedParticipants, max: area?.annualTargets?.participants || 1800 },
                  { label: 'Target Overall Score', done: s.overallScore, max: area?.annualTargets?.targetScore || 85 },
                ].map((t) => {
                  const pct = Math.min(100, Math.round((t.done / Math.max(1, t.max)) * 100));
                  return (
                    <div key={t.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-[#10283B]">{t.label}</span>
                        <span className="text-[#4B6478] tabular-nums">{formatNumber(t.done)} / {formatNumber(t.max)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E6F3F1] overflow-hidden">
                        <div className="h-full rounded-full bg-[#0D9488]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {area?.slug && (
                <Link
                  to={`/areas/${area.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E2436] hover:text-[#0F766E]"
                >
                  View public committee profile <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Recent Reports */}
            <div className="lg:col-span-7 liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#CFE3E0]">
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">Recent reports</h2>
                <Link to="/area/reports" className="text-xs font-bold text-[#0F766E] hover:underline">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-[#CFE3E0]">
                {(data.recentReports || []).map((rep) => (
                  <div key={rep._id} className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0E2436] truncate">{rep.title}</p>
                      <p className="text-xs text-[#4B6478] tabular-nums">
                        <span className="font-mono" translate="no">{rep.uniqueId}</span> · {formatDate(rep.eventDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <StatusBadge status={rep.status} />
                      <span className="hidden sm:inline text-xs font-bold text-[#0E2436] tabular-nums w-14 text-right">
                        {formatNumber(rep.totalAwardedScore, 1)} pts
                      </span>
                    </div>
                  </div>
                ))}
                {!(data.recentReports || []).length && (
                  <div className="px-6 py-10 text-center text-xs text-[#4B6478]">
                    No reports submitted yet. Tap <strong>Submit</strong> to add your first project.
                  </div>
                )}
              </div>
            </div>

            {/* Announcements & Alerts */}
            <div className="lg:col-span-5 space-y-5">
              <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#0E2436] mb-3">
                  <Megaphone className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
                  Admin announcements
                </h2>
                <div className="space-y-3">
                  {(data.announcements || []).slice(0, 3).map((a) => (
                    <div key={a._id} className="border-l-2 border-[#0E2436] pl-3">
                      <p className="text-xs font-bold text-[#0E2436]">{a.title}</p>
                      <p className="text-[11px] text-[#4B6478] line-clamp-2 mt-0.5">{a.body}</p>
                    </div>
                  ))}
                  {!(data.announcements || []).length && (
                    <p className="text-xs text-[#4B6478]">No announcements yet.</p>
                  )}
                </div>
              </div>

              <div className="liquid-glass-strong specular-edge rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#0E2436]">
                    <Bell className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
                    Latest notifications
                  </h2>
                  <Link to="/area/notifications" className="text-[11px] font-bold text-[#0F766E] hover:underline">
                    See all
                  </Link>
                </div>
                <div className="space-y-2.5">
                  {(data.notifications || []).slice(0, 3).map((n) => (
                    <div key={n._id} className="text-xs border-b border-[#E6F3F1] pb-2 last:border-0">
                      <p className="font-semibold text-[#10283B]">{n.title}</p>
                      <p className="text-[#4B6478] mt-0.5">{n.message}</p>
                    </div>
                  ))}
                  {!(data.notifications || []).length && (
                    <p className="text-xs text-[#4B6478]">No notifications yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AreaShell>
  );
}
