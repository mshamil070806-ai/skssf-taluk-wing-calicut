import { useEffect, useState } from 'react';
import { AreaShell } from './AreaShell';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

export function AreaScoresPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    apiRequest('/api/area/scores')
      .then(setData)
      .catch((err) => toast(err.message, 'error'));
  }, [toast]);

  return (
    <AreaShell
      title="Marks & rank history"
      subtitle="Every approved project and mark awarded by Admin"
    >
      {data && (
        <div className="space-y-6">
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#0E2436]">Committee Total Marks</h2>
                <p className="text-xs text-[#4B6478]">
                  {data.areaSummary?.rank ? `Current Rank #${data.areaSummary.rank}` : 'Unranked — awaiting first approved mark'}
                </p>
              </div>
              <p className="font-display text-4xl font-semibold text-[#0F766E] tabular-nums">
                {formatNumber(data.entries.reduce((s, e) => s + (e.pointsAwarded || 0), 0), 1)} <span className="text-sm font-sans text-[#4B6478]">marks</span>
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
                  +{formatNumber(entry.pointsAwarded, 1)}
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
              <h2 className="font-display text-lg font-semibold text-[#0E2436]">Awarded marks ledger</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white/48 border-b border-[#CFE3E0] font-semibold text-[#4B6478]">
                    <th className="py-3 pl-6 pr-3">Project / Report</th>
                    <th className="py-3 px-3 text-right">Marks</th>
                    <th className="py-3 px-3">Admin Note</th>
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
                        +{formatNumber(entry.pointsAwarded, 1)}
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
