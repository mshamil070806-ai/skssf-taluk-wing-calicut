import { useState } from 'react';
import { AreaShell } from './AreaShell';
import { useLiveData } from '../../lib/useLiveData';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, formatMarks } from '../../lib/format';
import { useLang } from '../../context/LangContext';

export function AreaScoresPage() {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  const [team, setTeam] = useState(false);
  const { data, error, refresh } = useLiveData('/api/area/scores' + (team ? '?scope=committee' : ''), 15000);
  return (
    <AreaShell title={ml ? 'മാർക്കും റാങ്കും' : 'Marks & rank'}>
      {user.areaId && <div className="rank-switch mb-5">
        <button aria-pressed={!team} onClick={() => setTeam(false)}>{ml ? 'വ്യക്തിഗതം' : 'My marks'}</button>
        <button aria-pressed={team} onClick={() => setTeam(true)}>{ml ? 'കമ്മിറ്റി' : 'Committee'}</button>
      </div>}
      {error && <div role="alert" className="refresh-error">{error}<button onClick={refresh}>Retry</button></div>}
      {!error && !data && <p role="status">{ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading marks…'}</p>}
      {data && (
        <div className="space-y-6">
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#0E2436]">{team ? user.area.name : ml ? 'ആകെ മാർക്ക്' : 'My total marks'}</h2>
                <p className="text-xs text-[#4B6478]">
                  {data.rank ? `Current Rank #${data.rank}` : 'Unranked — awaiting first approved mark'}
                </p>
              </div>
              <p className="font-display text-4xl font-semibold text-[#0F766E] tabular-nums">
                {formatMarks(data.entries.reduce((s, e) => s + e.pointsAwarded, 0))} <span className="text-sm font-sans text-[#4B6478]">marks</span>
              </p>
            </div>
          </div>

          {/* Mobile Marks Cards */}
          <div className="space-y-2.5 md:hidden">
            {data.entries.map((entry) => (
              <div key={entry._id} className="liquid-glass-strong specular-edge rounded-2xl p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-semibold text-[#0F766E]" translate="no">
                    {entry.reportId?.uniqueId}
                  </span>
                  <p className="text-sm font-bold text-[#0E2436] truncate">{entry.reportId?.title}</p>
                  {entry.comment && <p className="mt-1 text-xs text-[#4B6478]">{entry.comment}</p>}
                  <p className="mt-1 text-[10px] text-[#4B6478] tabular-nums">{formatDateTime(entry.updatedAt)}</p>
                </div>
                <span className="font-display text-xl font-semibold text-[#0F766E] tabular-nums shrink-0">
                  +{formatMarks(entry.pointsAwarded)}
                </span>
              </div>
            ))}
            {!data.entries.length && (
              <div className="liquid-glass-strong specular-edge rounded-2xl p-8 text-center text-xs text-[#4B6478]">
                No marks awarded yet. Submit a project report with photos or videos to begin.
              </div>
            )}
          </div>

          <div className="hidden md:block liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#CFE3E0]">
              <h2 className="font-display text-lg font-semibold text-[#0E2436]">Mark history</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white/48 border-b border-[#CFE3E0] font-semibold text-[#4B6478]">
                    <th className="py-3 pl-6 pr-3">Project / Report</th>
                    <th className="py-3 px-3 text-right">Marks</th>
                    {!team && <th className="py-3 px-3">Admin note</th>}
                    <th className="py-3 pr-6 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CFE3E0]">
                  {data.entries.map((entry) => (
                    <tr key={entry._id}>
                      <td className="py-3.5 pl-6 pr-3">
                        <span className="font-mono font-semibold text-[#0F766E]" translate="no">
                          {entry.reportId?.uniqueId}
                        </span>
                        <span className="block text-[#0E2436] font-medium">{entry.reportId?.title}</span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-[#0F766E] text-sm tabular-nums">
                        +{formatMarks(entry.pointsAwarded)}
                      </td>
                      <td className="py-3.5 px-3 text-[#4B6478] max-w-xs">{entry.comment || '—'}</td>
                      <td className="py-3.5 pr-6 text-right text-[#4B6478] whitespace-nowrap">
                        {formatDateTime(entry.updatedAt)}
                      </td>
                    </tr>
                  ))}
                  {!data.entries.length && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-[#4B6478]">
                        No marks awarded yet. Submit a project report with photos or videos to begin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AreaShell>
  );
}
