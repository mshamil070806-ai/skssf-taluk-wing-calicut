import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { apiRequest, downloadFile } from '../../lib/api';
import { formatMonthShort, formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#FF6B57', '#0D9488', '#0E2436', '#0EA5E9', '#8B5CF6'];

export function AdminAnalyticsPage() {
  const { toast } = useToast();
  const [period, setPeriod] = useState('monthly');
  const [data, setData] = useState(null);

  useEffect(() => {
    apiRequest(`/api/public/leaderboard?period=${period}`)
      .then(setData)
      .catch((err) => toast(err.message, 'error'));
  }, [period, toast]);

  const exportFile = async (kind) => {
    try {
      if (kind === 'pdf') {
        await downloadFile(`/api/admin/exports/pdf?period=${period}`, `area-connect-official-${period}.pdf`);
      } else if (kind === 'excel') {
        await downloadFile(`/api/admin/exports/excel?period=${period}`, `area-connect-official-${period}.xlsx`);
      } else {
        await downloadFile('/api/admin/exports/audit-csv', 'area-connect-audit-log.csv');
      }
      toast(`Exported ${kind.toUpperCase()} successfully.`);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <AdminShell
      title="Analytics & official exports"
      subtitle="Monthly, quarterly, and annual comparison with PDF, Excel, and Audit CSV downloads"
      headerActions={
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportFile('pdf')} className="btn-civic inline-flex items-center gap-1.5 rounded-lg border border-[#0E2436] bg-white px-3.5 py-2 text-xs font-bold text-[#0E2436] hover:bg-[#0E2436] hover:text-white">
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> PDF
          </button>
          <button type="button" onClick={() => exportFile('excel')} className="btn-civic inline-flex items-center gap-1.5 rounded-lg bg-[#0E2436] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#134054]">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" /> Excel
          </button>
          <button type="button" onClick={() => exportFile('csv')} className="btn-civic inline-flex items-center gap-1.5 rounded-lg border border-[#CFE3E0] bg-white px-3.5 py-2 text-xs font-bold text-[#2E495C] hover:border-[#0D9488]">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Audit CSV
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          {['monthly', 'quarterly', 'overall'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-4 py-2 text-xs font-bold capitalize border transition-colors ${
                period === p
                  ? 'bg-[#0E2436] text-white border-[#0E2436]'
                  : 'bg-white text-[#4B6478] border-[#CFE3E0] hover:border-[#0E2436]'
              }`}
            >
              {p === 'overall' ? 'Annual Overall' : p}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-[#0E2436]">Multi-month score trajectory</h2>
            <div className="mt-4 h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={(data?.monthlySeries || []).map((m) => ({ ...m, label: formatMonthShort(m.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4E8E5" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4B6478' }} />
                  <YAxis domain={[0, 'auto']} tick={{ fontSize: 12, fill: '#4B6478' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {(data?.leaderboard || []).map((r, idx) => (
                    <Line key={r.code} type="monotone" dataKey={r.code} name={r.name} stroke={COLORS[idx % COLORS.length]} strokeWidth={2.5} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="liquid-glass-strong specular-edge rounded-2xl p-6">
            <h2 className="font-display text-lg font-semibold text-[#0E2436]">Participation &amp; approved count</h2>
            <div className="mt-4 h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.leaderboard || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4E8E5" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#0E2436', fontWeight: 700 }} />
                  <YAxis tick={{ fontSize: 11, fill: '#4B6478' }} />
                  <Tooltip />
                  <Bar dataKey="totalParticipants" name="Participants" fill="#0E2436" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Mobile Summary Cards */}
        <div className="space-y-2.5 md:hidden">
          {(data?.leaderboard || []).map((r) => (
            <div key={r.areaId} className="liquid-glass-strong specular-edge rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#0F766E] tabular-nums">
                  {r.rank ? `Rank #${r.rank}` : 'Unranked'}
                </p>
                <p className="text-sm font-bold text-[#0E2436] truncate">{r.name}</p>
                <p className="text-[11px] text-[#4B6478] tabular-nums">
                  {r.approvedReports} approved · {r.pendingReports} pending · {formatNumber(r.totalParticipants)} reach
                </p>
              </div>
              <span className="font-display text-xl font-semibold text-[#0E2436] tabular-nums shrink-0">
                {formatNumber(r.score, 1)}
              </span>
            </div>
          ))}
        </div>

        <div className="hidden md:block liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#CFE3E0] flex justify-between items-center">
            <h2 className="font-display text-lg font-semibold text-[#0E2436]">Summary ledger</h2>
            <span className="text-xs text-[#4B6478]">
              Formula: <strong className="text-[#0E2436]">{period === 'overall' ? 'Total Marks Sum' : period === 'quarterly' ? 'Quarterly Average' : 'Monthly Cycle'}</strong>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-white/48 border-b border-[#CFE3E0] text-xs font-semibold text-[#4B6478]">
                  <th className="py-3 pl-6 pr-3">Rank</th>
                  <th className="py-3 px-3">Area</th>
                  <th className="py-3 px-3 text-right">Approved</th>
                  <th className="py-3 px-3 text-right">Pending</th>
                  <th className="py-3 px-3 text-right">Participants</th>
                  <th className="py-3 pr-6 text-right">{period === 'overall' ? 'Total Marks' : 'Score'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CFE3E0]">
                {(data?.leaderboard || []).map((r) => (
                  <tr key={r.areaId}>
                    <td className="py-3.5 pl-6 pr-3 font-bold text-[#0F766E] tabular-nums">{r.rank ? `#${r.rank}` : '—'}</td>
                    <td className="py-3.5 px-3 font-semibold text-[#0E2436]">{r.name}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{r.approvedReports}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums text-[#B45309]">{r.pendingReports}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{formatNumber(r.totalParticipants)}</td>
                    <td className="py-3.5 pr-6 text-right font-display text-lg font-semibold text-[#0E2436] tabular-nums">{formatNumber(r.score, 1)}</td>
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
