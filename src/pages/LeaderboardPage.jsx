import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download, FileSpreadsheet, TrendingUp, TrendingDown, Minus, ArrowUpRight, Search } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { AreaCrest } from '../components/ui/AreaCrest';
import { GlassCard } from '../components/motion/GlassCard';
import { apiRequest, downloadFile } from '../lib/api';
import { formatMarks, formatMonthLabel, formatMonthShort, formatNumber } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useLang } from '../context/LangContext';
import { useLiveData } from '../lib/useLiveData';
import { Podium, RankingTabs } from '../components/ui/TopRankings';

const AREA_COLORS = ['#FF6B57', '#0D9488', '#0E2436', '#0EA5E9', '#8B5CF6'];

export function LeaderboardPage() {
  const [params, setParams] = useSearchParams();
  const committees = params.get('view') === 'committees';
  const monthly = params.get('period') === 'monthly';
  const change = (showTeams, month) => setParams({
    view: showTeams ? 'committees' : 'members',
    ...(month ? { period: 'monthly' } : {}),
  });
  const tabs = <RankingTabs committees={committees} onChange={teams => change(teams, monthly)} />;
  return committees
    ? <CommitteeRankings tabs={tabs} monthly={monthly} />
    : <MemberRankings tabs={tabs} monthly={monthly} onChange={month => change(false, month)} />;
}

function MemberRankings({ tabs, monthly, onChange }) {
  const ml = useLang().lang === 'ml';
  const [search, setSearch] = useState('');
  const { data, error, refresh } = useLiveData('/api/public/members/leaderboard?period=' + (monthly ? 'monthly' : 'overall'));
  const rows = data?.leaderboard.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="min-h-dvh flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 portal-wrap pb-20 pt-8 sm:pt-12">
        <div className="board-header">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-pine">{ml ? 'റാങ്ക് പട്ടിക' : 'Scoreboard'}</h1>
          <div className="board-controls">
            {tabs}
            <select className="liquid-input rounded-lg px-2 py-2 text-sm font-semibold" aria-label={ml ? 'കാലയളവ്' : 'Ranking period'}
              value={monthly ? 'monthly' : 'overall'} onChange={e => onChange(e.target.value === 'monthly')}>
              <option value="overall">{ml ? 'ആകെ' : 'Overall'}</option>
              <option value="monthly">{ml ? 'പ്രതിമാസം' : 'Monthly'}</option>
            </select>
          </div>
        </div>
        <p className="text-muted text-sm mb-6">
          {monthly && data && <strong>{formatMonthLabel(data.activeMonth)} · </strong>}
          {ml ? 'അംഗീകരിച്ച റിപ്പോർട്ടുകളുടെ ആകെ മാർക്കാണ് റാങ്കിനായി കണക്കാക്കുന്നത്.' : 'Member rankings use the total marks awarded for approved reports.'}
        </p>
        <Podium rows={data?.leaderboard} error={error} refresh={refresh} />
        <section className="liquid-glass rounded-2xl mt-8 overflow-hidden">
          <div className="flex flex-wrap gap-3 justify-between items-center p-5">
            <h2 className="text-xl font-bold text-pine">{ml ? 'അംഗങ്ങളുടെ റാങ്ക്' : 'Member rankings'}</h2>
            <label className="relative">
              <Search size={16} className="absolute top-3 left-3 text-muted" />
              <input type="search" aria-label={ml ? 'പേര് തിരയുക' : 'Find a member'} placeholder={ml ? 'പേര് തിരയുക' : 'Find a member'}
                className="liquid-input w-full rounded-xl py-2 pl-9 pr-3 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
            </label>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-pine text-white">
              <tr>
                <th className="py-3 px-4">{ml ? 'റാങ്ക്' : 'Rank'}</th>
                <th>{ml ? 'അംഗം' : 'Member'}</th>
                <th className="hidden sm:table-cell text-right">{ml ? 'മാർക്ക് ലഭിച്ച റിപ്പോർട്ടുകൾ' : 'Marked reports'}</th>
                <th className="text-right px-5">{ml ? 'മാർക്ക്' : 'Marks'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dde6e2] tabular-nums">
              {rows?.map(row => <tr key={row.rank}>
                <td className="px-5 py-4 text-leaf font-bold">#{row.rank}</td>
                <th scope="row" className="wrap-anywhere">{row.name}</th>
                <td className="hidden sm:table-cell text-right">{row.markedReports}</td>
                <td className="text-right text-pine font-bold px-5">{formatMarks(row.score)}</td>
              </tr>)}
            </tbody>
          </table>
          {!rows?.length && !error && <p className="text-center py-9 px-4 text-muted text-sm">
            {!data ? (ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading…') : search ? (ml ? 'പേര് കണ്ടെത്തിയില്ല.' : 'No members match this name.')
              : (ml ? 'അഡ്മിൻ മാർക്ക് നൽകിയാൽ പട്ടിക ഇവിടെ കാണാം.' : 'Rankings will appear when the admin awards marks.')}
          </p>}
        </section>
      </main>
      <Footer />
    </div>
  );
}

function CommitteeRankings({ tabs, monthly }) {
  const { toast } = useToast();
  const [period, setPeriod] = useState(monthly ? 'monthly' : 'overall');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [data, setData] = useState(null);
  const [compareIds, setCompareIds] = useState([]);
  const [query, setQuery] = useState('');
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ period });
    if (period === 'monthly' && selectedMonth) params.set('month', selectedMonth);
    apiRequest(`/api/public/leaderboard?${params.toString()}`)
      .then((res) => {
        setData(res);
        setCompareIds((prev) =>
          prev.length ? prev : res.leaderboard.slice(0, 2).map((r) => r.areaId)
        );
      })
      .catch((err) => toast(err.message, 'error'));
  }, [period, selectedMonth, toast]);

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      return prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id];
    });
  };

  const handleExport = async (type) => {
    setExporting(type);
    try {
      const qs = new URLSearchParams({ period });
      if (period === 'monthly' && selectedMonth) qs.set('month', selectedMonth);
      await downloadFile(
        `/api/public/exports/${type}?${qs.toString()}`,
        `area-connect-${period}.${type === 'pdf' ? 'pdf' : 'xlsx'}`
      );
      toast(`Downloaded ${type.toUpperCase()} report.`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setExporting('');
    }
  };

  const filteredRows = (data?.leaderboard || []).filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name?.toLowerCase().includes(q) ||
      r.nameMl?.toLowerCase().includes(q) ||
      r.code?.toLowerCase().includes(q) ||
      r.coordinatorName?.toLowerCase().includes(q)
    );
  });

  const comparedRows = (data?.leaderboard || []).filter((r) => compareIds.includes(r.areaId));

  return (
    <div className="min-h-dvh liquid-ambient-light flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 pt-8 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex justify-end">{tabs}</div>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#0E2436]/10">
            <div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0E2436]">
                Live committee rank board
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#4B6478]">
                {(data?.leaderboard || []).some((r) => r.hasScore)
                  ? `Showing all ${data.leaderboard.length} committees — ranked automatically by highest total marks.`
                  : (data?.leaderboard || []).some((r) => r.rank !== null)
                    ? `Showing all ${data.leaderboard.length} committees — official ranks assigned by Admin.`
                    : `Showing all ${data?.leaderboard?.length || 0} committees. Marks and ranks appear automatically once Admin approves & marks reports.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={exporting === 'pdf'}
                onClick={() => handleExport('pdf')}
                className="btn-civic liquid-glass inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#0E2436] hover:border-[#0D9488] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {exporting === 'pdf' ? 'Generating…' : 'Export PDF'}
              </button>
              <button
                type="button"
                disabled={exporting === 'excel'}
                onClick={() => handleExport('excel')}
                className="btn-civic inline-flex items-center gap-2 rounded-xl bg-[#0E2436] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#134054] shadow-md disabled:opacity-60"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />
                {exporting === 'excel' ? 'Generating…' : 'Export Excel'}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="liquid-glass inline-flex rounded-2xl p-1">
              {[
                { key: 'overall', label: 'Total Marks' },
                { key: 'monthly', label: 'Monthly' },
                { key: 'quarterly', label: 'Quarterly' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPeriod(tab.key)}
                  className={`relative rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold ${
                    period === tab.key ? 'text-white' : 'text-[#4B6478] hover:text-[#0E2436]'
                  }`}
                >
                  {period === tab.key && (
                    <motion.span
                      layoutId="lb-period-tab"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#0E2436] shadow-md"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none min-w-[180px]">
                <Search className="h-4 w-4 text-[#4B6478] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search committee on rank board"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search committee…"
                  className="liquid-input w-full sm:w-52 rounded-xl py-2 pl-9 pr-3 text-xs font-medium text-[#0E2436]"
                />
              </div>
              {period === 'monthly' && data?.availableMonths?.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="lb-month" className="text-xs font-semibold text-[#4B6478] hidden sm:inline">
                    Cycle Month
                  </label>
                  <select
                    id="lb-month"
                    value={selectedMonth || data.activeMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="liquid-input rounded-xl px-3 py-2 text-xs font-semibold text-[#0E2436]"
                  >
                    {data.availableMonths.map((mk) => (
                      <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Card Rank View */}
          <div className="mt-5 space-y-3 md:hidden">
            {filteredRows.map((row) => {
              const selected = compareIds.includes(row.areaId);
              return (
                <GlassCard key={row.areaId} className="rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <Link to={`/areas/${row.slug}`} className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold tabular-nums ${
                          row.rank === 1
                            ? 'bg-gradient-to-br from-[#FF8575] to-[#FF6B57] text-white'
                            : row.rank === 2
                              ? 'bg-[#0D9488] text-white'
                              : 'bg-[#0E2436]/10 text-[#10283B]'
                        }`}
                      >
                        {row.rank ?? '—'}
                      </span>
                      <AreaCrest code={row.code} logoUrl={row.logoUrl} rank={row.rank} size={36} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0E2436] truncate">{row.name}</p>
                        <p className="text-[11px] text-[#4B6478] truncate">{row.coordinatorName}</p>
                      </div>
                    </Link>
                    <div className="text-right shrink-0">
                      {row.hasScore ? (
                        <span className="font-display text-xl font-semibold text-[#0E2436] tabular-nums">
                          {formatNumber(row.score, 1)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#0E2436]/6 px-2 py-0.5 text-[10px] font-semibold text-[#4B6478]">
                          {row.rank !== null ? 'Ranked' : 'Not set'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#0E2436]/8 text-[11px]">
                    <span className="text-[#4B6478] tabular-nums">
                      {row.approvedReports} reports · {formatNumber(row.totalParticipants)} reach
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCompare(row.areaId)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        selected
                          ? 'border-[#0D9488] bg-[#0D9488]/18 text-[#0F766E]'
                          : 'border-[#0E2436]/12 bg-white/70 text-[#4B6478]'
                      }`}
                    >
                      {selected ? 'Selected' : 'Compare'}
                    </button>
                  </div>
                </GlassCard>
              );
            })}
            {!filteredRows.length && (
              <GlassCard className="rounded-2xl p-8 text-center text-sm text-[#4B6478]">
                {data ? (query ? `No committees match “${query}”.` : 'No committees added yet.') : 'Loading live rank board…'}
              </GlassCard>
            )}
          </div>

          <div className="mt-6 hidden md:block liquid-glass-strong specular-edge rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0E2436]/95 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/92">
                    <th className="py-4 pl-5 pr-2">Rank</th>
                    <th className="py-4 px-3">Area Committee</th>
                    <th className="py-4 px-3 text-right">Approved</th>
                    <th className="py-4 px-3 text-right">Participants</th>
                    {period === 'monthly' && <th className="py-4 px-3 text-right">Prev Month</th>}
                    {period === 'monthly' && <th className="py-4 px-3 text-right">Delta</th>}
                    <th className="py-4 pl-3 pr-5 text-right">Marks</th>
                    <th className="py-4 pr-5 text-right">Compare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0E2436]/8">
                  {filteredRows.map((row) => {
                    const selected = compareIds.includes(row.areaId);
                    const DeltaIcon =
                      row.delta > 0 ? TrendingUp : row.delta < 0 ? TrendingDown : Minus;
                    return (
                      <tr key={row.areaId} className="hover:bg-white/65 transition-colors">
                        <td className="py-4 pl-5 pr-2">
                            <span
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-semibold tabular-nums ${
                                row.rank === 1
                                  ? 'bg-gradient-to-br from-[#FF8575] to-[#FF6B57] text-white'
                                  : row.rank === 2
                                    ? 'bg-[#0D9488] text-white'
                                    : 'bg-[#0E2436]/10 text-[#10283B]'
                              }`}
                            >
                            {row.rank ?? '—'}
                          </span>
                        </td>
                        <td className="py-4 px-3">
                          <Link to={`/areas/${row.slug}`} className="flex items-center gap-3 group">
                            <AreaCrest
                              code={row.code}
                              logoUrl={row.logoUrl}
                              rank={row.rank}
                              size={38}
                            />
                            <div>
                              <p className="text-sm font-bold text-[#0E2436] group-hover:text-[#0F766E] inline-flex items-center gap-1">
                                {row.name}
                                <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                              </p>
                              <p className="text-xs text-[#4B6478]">{row.coordinatorName}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="py-4 px-3 text-right text-sm tabular-nums text-[#2E495C]">{row.approvedReports}</td>
                        <td className="py-4 px-3 text-right text-sm tabular-nums text-[#2E495C]">{formatNumber(row.totalParticipants)}</td>
                        {period === 'monthly' && (
                          <td className="py-4 px-3 text-right text-sm tabular-nums text-[#4B6478]">
                            {formatNumber(row.previousScore, 1)}
                          </td>
                        )}
                        {period === 'monthly' && (
                          <td className="py-4 px-3 text-right">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                                row.delta > 0 ? 'text-[#0F766E]' : row.delta < 0 ? 'text-[#BE123C]' : 'text-[#4B6478]'
                              }`}
                            >
                              <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              {row.delta > 0 ? `+${row.delta}` : row.delta}
                            </span>
                          </td>
                        )}
                        <td className="py-4 pl-3 pr-5 text-right">
                          {row.hasScore ? (
                            <span className="font-display text-xl font-semibold text-[#0E2436] tabular-nums">
                              {formatNumber(row.score, 1)}
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                row.rank !== null
                                  ? 'bg-[#0D9488]/14 text-[#0F766E]'
                                  : 'bg-[#0E2436]/6 text-[#4B6478]'
                              }`}
                            >
                              {row.rank !== null ? 'Ranked' : 'Not set'}
                            </span>
                          )}
                        </td>
                        <td className="py-4 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => toggleCompare(row.areaId)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-[#0D9488] bg-[#0D9488]/18 text-[#0F766E]'
                                : 'border-[#0E2436]/12 bg-white/60 text-[#4B6478] hover:border-[#0E2436]'
                            }`}
                          >
                            {selected ? 'Selected' : 'Compare'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <GlassCard className="lg:col-span-7 rounded-3xl p-6">
              <h2 className="font-display text-xl font-semibold text-[#0E2436]">Monthly marks history</h2>
              <p className="mt-1 text-xs text-[#4B6478]">Total marks awarded per month across all committees</p>
              <div className="mt-6 h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={(data?.monthlySeries || []).map((p) => ({
                      ...p,
                      label: formatMonthShort(p.month),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,27,52,0.09)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4B6478' }} />
                    <YAxis domain={[0, 'auto']} tick={{ fontSize: 12, fill: '#4B6478' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid rgba(255,255,255,0.8)', background: 'rgba(255,255,255,0.9)', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {(data?.leaderboard || []).map((row, idx) => (
                      <Line
                        key={row.code}
                        type="monotone"
                        dataKey={row.code}
                        name={row.name}
                        stroke={AREA_COLORS[idx % AREA_COLORS.length]}
                        strokeWidth={idx === 0 ? 3 : 2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 rounded-3xl p-6">
              <h2 className="font-display text-xl font-semibold text-[#0E2436]">Marks comparison</h2>
              <p className="mt-1 text-xs text-[#4B6478]">Selected committees ranked side-by-side by total marks</p>
              <div className="mt-6 h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparedRows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,27,52,0.09)" />
                    <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#0E2436', fontWeight: 700 }} />
                    <YAxis domain={[0, 'auto']} tick={{ fontSize: 12, fill: '#4B6478' }} />
                    <Tooltip formatter={(v) => [`${v} marks`, 'Total Marks']} />
                    <Bar dataKey="score" radius={[8, 8, 0, 0]} barSize={36}>
                      {comparedRows.map((entry, idx) => (
                        <Cell key={entry.areaId} fill={AREA_COLORS[idx % AREA_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
