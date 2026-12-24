import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowLeft, MapPin, Mail, Phone, Users, Calendar, Award, ThumbsUp, Share2 } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { AreaCrest } from '../components/ui/AreaCrest';
import { MediaLightbox } from '../components/ui/MediaLightbox';
import { GlassCard } from '../components/motion/GlassCard';
import { apiRequest } from '../lib/api';
import { formatDate, formatMonthShort, formatNumber } from '../lib/format';
import { useToast } from '../context/ToastContext';

export function AreaProfilePage() {
  const { slug } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    apiRequest(`/api/public/areas/${slug}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [slug]);

  const handleVote = async (workId) => {
    try {
      const res = await apiRequest(`/api/public/works/${workId}/vote`, { method: 'POST' });
      setData((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r._id === workId ? { ...r, votesCount: res.votesCount, hasVoted: res.hasVoted } : r
        ),
      }));
      toast(res.hasVoted ? 'Vote recorded!' : 'Vote removed.');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (error) {
    return (
      <div className="min-h-dvh flex flex-col liquid-ambient-light">
        <Navbar />
        <main className="flex-1 pt-32 px-4 text-center">
          <h1 className="font-display text-3xl text-[#0E2436]">Area not found</h1>
          <p className="mt-2 text-sm text-[#4B6478]">{error}</p>
          <Link to="/" className="mt-6 inline-block rounded-xl bg-[#0E2436] px-5 py-2.5 text-sm font-semibold text-white">
            Return home
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const area = data?.area;
  const targets = data?.targetProgress;

  return (
    <div className="min-h-dvh flex flex-col liquid-ambient-light">
      <Navbar overDarkHero />
      <main className="flex-1">
        <section className="relative liquid-ambient-dark text-white pt-28 pb-14 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <div className="absolute -top-16 left-[10%] h-[360px] w-[360px] rounded-full liquid-orb-teal" />
            <div className="absolute bottom-[-24%] right-[8%] h-[340px] w-[340px] rounded-full liquid-orb-coral" />
          </div>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5EEAD4] hover:text-white mb-6"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to leaderboard
            </Link>

            {area ? (
              <GlassCard dark className="rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                <div className="lg:col-span-8 flex flex-col sm:flex-row sm:items-center gap-5">
                  <AreaCrest code={area.code} logoUrl={area.logoUrl} rank={data.rank} size={76} />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#FFABA0]">
                      {data.rank ? `Rank #${data.rank}` : 'Unranked'} · {area.code}
                    </p>
                    <h1 className="mt-1 font-display text-3xl sm:text-5xl font-semibold text-white">
                      {area.name}
                    </h1>
                    <p className="font-ml mt-1 text-base text-white/75">{area.nameMl}</p>
                    <p className="mt-2 text-sm text-white/80 max-w-2xl">{area.description}</p>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-wrap lg:justify-end items-end gap-6 border-t lg:border-t-0 border-white/15 pt-5 lg:pt-0">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-white/60">Monthly Score</p>
                    <p className="font-display text-3xl sm:text-4xl font-semibold text-[#5EEAD4] tabular-nums">
                      {data.hasScore ? formatNumber(data.monthlyScore, 1) : data.rank !== null ? 'Ranked' : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-white/60">Total Marks</p>
                    <p className="font-display text-3xl sm:text-4xl font-semibold text-[#FF8575] tabular-nums">
                      {data.overallScore > 0 || data.hasScore ? formatNumber(data.overallScore, 1) : '—'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const url = window.location.href;
                      try {
                        if (navigator.share) {
                          await navigator.share({ title: area.name, url });
                        } else if (navigator.clipboard) {
                          await navigator.clipboard.writeText(url);
                          toast('Profile link copied.');
                        }
                      } catch {
                        // cancelled
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
                  </button>
                </div>
              </GlassCard>
            ) : (
              <div className="h-44 animate-pulse bg-white/10 rounded-3xl" />
            )}
          </div>
        </section>

        {area && (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <GlassCard className="lg:col-span-5 rounded-3xl p-6 space-y-6">
                <h2 className="font-display text-xl font-semibold text-[#0E2436]">Annual target tracking</h2>
                {[
                  { label: 'Verified Activities', done: targets.activitiesDone, target: targets.activitiesTarget },
                  { label: 'Citizen Participation', done: targets.participantsDone, target: targets.participantsTarget },
                  { label: 'Annual Score Target', done: targets.scoreCurrent, target: targets.scoreTarget, suffix: ' pts' },
                ].map((item) => {
                  const pct = Math.min(100, Math.round((item.done / Math.max(1, item.target)) * 100));
                  return (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span className="text-[#0E2436]">{item.label}</span>
                        <span className="text-[#4B6478] tabular-nums">
                          {formatNumber(item.done)} / {formatNumber(item.target)}
                          {item.suffix || ''} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#0E2436]/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0D9488] to-[#FF6B57]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="border-t border-[#0E2436]/10 pt-5 space-y-2 text-xs text-[#4B6478]">
                  <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />{area.headquarters || 'District Sector Office'}</p>
                  <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />{area.coordinatorEmail}</p>
                  {area.coordinatorPhone && <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />{area.coordinatorPhone}</p>}
                </div>
              </GlassCard>

              <GlassCard className="lg:col-span-7 rounded-3xl p-6">
                <h2 className="font-display text-xl font-semibold text-[#0E2436]">Performance score history</h2>
                <p className="text-xs text-[#4B6478] mt-1">Monthly awarded mark totals</p>
                <div className="mt-5 h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.scoreHistory.map((h) => ({ ...h, label: formatMonthShort(h.month) }))}>
                      <defs>
                        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#FF6B57" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(7,26,29,0.09)" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4B6478' }} />
                      <YAxis domain={[0, 'auto']} tick={{ fontSize: 12, fill: '#4B6478' }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="score" stroke="#0D9488" strokeWidth={2.5} fill="url(#areaGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>
            </div>

            {(area.members || []).length > 0 && (
              <GlassCard className="rounded-3xl p-6">
                <h2 className="font-display text-xl font-semibold text-[#0E2436]">Committee members</h2>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {(area.members || []).map((m, idx) => (
                    <div key={`${m.name}-${m.role}-${idx}`} className="rounded-xl border border-white/80 bg-white/55 px-4 py-3 border-l-2 border-l-[#0D9488]">
                      <p className="text-sm font-bold text-[#0E2436]">{m.name}</p>
                      <p className="text-xs text-[#4B6478]">{m.role}</p>
                      {m.phone && <p className="mt-1 text-[11px] text-[#4B6478] tabular-nums">{m.phone}</p>}
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0E2436] mb-5">
                Verified activity history ({data.reports.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.reports.map((rep) => (
                  <GlassCard key={rep._id} className="rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => setLightbox({ ...rep, areaId: area })}
                        aria-label={`Preview ${rep.title}`}
                        className="block w-full h-44 bg-gradient-to-br from-[#0E2436] via-[#134054] to-[#0D9488] overflow-hidden"
                      >
                        {rep.evidence?.find((e) => e.mediaType === 'image')?.url ? (
                          <img
                            src={rep.evidence.find((e) => e.mediaType === 'image').url}
                            alt={rep.title}
                            width={480}
                            height={300}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : rep.evidence?.find((e) => e.mediaType === 'video')?.url ? (
                          <video
                            src={rep.evidence.find((e) => e.mediaType === 'video').url}
                            preload="metadata"
                            muted
                            className="h-full w-full object-cover bg-[#0E2436]"
                          />
                        ) : area.coverImageUrl ? (
                          <img
                            src={area.coverImageUrl}
                            alt={rep.title}
                            width={480}
                            height={300}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center">
                            <AreaCrest code={area.code} logoUrl={area.logoUrl} size={56} />
                          </div>
                        )}
                      </button>
                      <div className="p-4">
                        <div className="flex items-center justify-between text-xs text-[#4B6478]">
                          <span className="font-mono" translate="no">{rep.uniqueId}</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" aria-hidden="true" />
                            {formatDate(rep.eventDate)}
                          </span>
                        </div>
                        <button type="button" onClick={() => setLightbox({ ...rep, areaId: area })} className="text-left">
                          <h3 className="mt-2 font-display text-lg font-semibold text-[#0E2436] leading-snug hover:text-[#0F766E]">
                            {rep.title}
                          </h3>
                        </button>
                        <p className="mt-2 text-xs text-[#4B6478] line-clamp-2">{rep.description}</p>
                      </div>
                    </div>
                    <div className="px-4 py-3 border-t border-[#0E2436]/10 bg-white/40 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-[#4B6478] tabular-nums">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatNumber(rep.participationCount)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#0F766E] tabular-nums">
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          {rep.totalAwardedScore > 0 ? `${formatNumber(rep.totalAwardedScore, 1)} pts` : 'Not scored'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVote(rep._id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                          rep.hasVoted
                            ? 'bg-[#FF6B57] text-white border-[#FF6B57]'
                            : 'bg-white/80 text-[#0E2436] border-[#CFE3E0] hover:border-[#FF6B57]'
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                        {rep.hasVoted ? 'Voted' : 'Vote'} ({rep.votesCount || 0})
                      </button>
                    </div>
                  </GlassCard>
                ))}
              </div>
              {data.reports.length === 0 && (
                <GlassCard className="rounded-2xl p-10 text-center text-sm text-[#4B6478]">
                  No approved works published by this committee yet.
                </GlassCard>
              )}
            </div>
          </div>
        )}
      </main>
      <MediaLightbox report={lightbox} onClose={() => setLightbox(null)} />
      <Footer />
    </div>
  );
}
