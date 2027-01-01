import { Link, useSearchParams } from 'react-router-dom';
import { Edit3, FilePlus2, FileText } from 'lucide-react';
import { AreaShell } from './AreaShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { useLiveData } from '../../lib/useLiveData';
import { assetUrl } from '../../lib/api';
import { formatDate, formatDateTime, formatMarks, formatNumber } from '../../lib/format';
import { useLang } from '../../context/LangContext';

export function AreaReportsPage() {
  const [params, setParams] = useSearchParams();
  const ml = useLang().lang === 'ml';
  const status = params.get('status') || 'all';
  const reportId = params.get('report');
  const { data, error, refresh } = useLiveData('/api/area/reports', 15000);
  const reports = (data?.reports || []).filter(report => status === 'all' || report.status === status);
  const selected = data?.reports.find(report => report._id === reportId);
  const setSelected = report => {
    const next = new URLSearchParams(params);
    if (report) next.set('report', report._id);
    else next.delete('report');
    setParams(next, { replace: true });
  };
  const noRows = !data ? (error ? '' : ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading reports…')
    : status !== 'all' ? (ml ? 'ഈ വിഭാഗത്തിൽ റിപ്പോർട്ടില്ല.' : 'No reports match this status.')
    : (ml ? 'ഇതുവരെ റിപ്പോർട്ടുകൾ നൽകിയിട്ടില്ല.' : 'Your submitted reports will appear here.');
  const editable = report => report.canEdit && ['submitted', 'revision_requested'].includes(report.status);
  const marks = report => report.scores.length ? formatMarks(report.totalAwardedScore) : '—';

  return (
    <AreaShell
      title={ml ? 'എന്റെ റിപ്പോർട്ടുകൾ' : 'My reports'}
      subtitle={ml ? 'റിപ്പോർട്ട് തുറന്ന് അഡ്മിന്റെ മറുപടി കാണാം.' : 'Open a report to view feedback or make changes.'}
      headerActions={
        <Link
          to="/area/submit"
          className="btn-civic inline-flex items-center gap-2 rounded-lg bg-[#0E2436] px-4 py-2 text-xs font-bold text-white hover:bg-[#134054]"
        >
          <FilePlus2 className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
          {ml ? 'പുതിയ റിപ്പോർട്ട്' : 'New report'}
        </Link>
      }
    >
      <div className="space-y-5">
        {error && <div role="alert" className="refresh-error">{error}<button onClick={refresh}>Retry</button></div>}
        {reportId && data && !selected && <div className="refresh-error" role="alert">
          {ml ? 'റിപ്പോർട്ട് കണ്ടെത്തിയില്ല.' : 'This report is unavailable.'}
          <button onClick={() => setSelected(null)}>{ml ? 'അടയ്ക്കുക' : 'Dismiss'}</button>
        </div>}
        <div className="flex flex-wrap gap-2">
          {[
            ['all', ml ? 'എല്ലാം' : 'All'],
            ['submitted', ml ? 'പരിശോധനയിൽ' : 'Pending review'],
            ['revision_requested', ml ? 'തിരുത്തണം' : 'Revision needed'],
            ['approved', ml ? 'അംഗീകരിച്ചു' : 'Approved'],
            ['rejected', ml ? 'നിരസിച്ചു' : 'Rejected'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => setParams(key === 'all' ? {} : { status: key })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                status === key
                  ? 'bg-[#0E2436] text-white border-[#0E2436]'
                  : 'bg-white text-[#4B6478] border-[#CFE3E0] hover:border-[#0E2436]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Mobile Report Cards */}
        <div className="space-y-3 md:hidden">
          {reports.map((rep) => {
            const canEdit = editable(rep);
            return (
              <div key={rep._id} className="liquid-glass-strong specular-edge rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-semibold text-[#0F766E]" translate="no">
                      {rep.uniqueId}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelected(rep)}
                      className="text-left wrap-anywhere text-sm font-bold text-[#0E2436] mt-0.5"
                    >
                      {rep.title}
                    </button>
                  </div>
                  <StatusBadge status={rep.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-[#4B6478] pt-2 border-t border-[#CFE3E0]">
                  <span className="tabular-nums">
                    {formatDate(rep.eventDate)} {rep.scores.length > 0 && ' · ' + marks(rep) + ' pts'}
                  </span>
                  {canEdit ? (
                    <Link
                      to={`/area/reports/${rep._id}/edit`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#0D9488] bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" /> Edit
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelected(rep)}
                      className="text-xs font-bold text-[#0E2436]"
                    >
                      Details
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!reports.length && (
            <div className="liquid-glass-strong specular-edge rounded-2xl p-8 text-center text-sm text-[#4B6478]">
              {noRows}
            </div>
          )}
        </div>

        <div className="hidden md:block liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#0E2436] text-[11px] font-semibold uppercase tracking-[0.08em] text-white/90">
                  <th className="py-3.5 pl-5 pr-3">ID &amp; Activity</th>
                  <th className="py-3.5 px-3">Date</th>
                  <th className="py-3.5 px-3 text-right">Turnout</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3 text-right">Score</th>
                  <th className="py-3.5 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CFE3E0]">
                {reports.map((rep) => {
                  const canEdit = editable(rep);
                  return (
                    <tr key={rep._id} className="hover:bg-white/60 transition-colors">
                      <td className="py-4 pl-5 pr-3">
                        <p className="font-mono text-[11px] text-[#0F766E] font-semibold" translate="no">
                          {rep.uniqueId}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelected(rep)}
                          className="text-left wrap-anywhere font-bold text-[#0E2436] hover:text-[#0F766E]"
                        >
                          {rep.title}
                        </button>
                      </td>
                      <td className="py-4 px-3 text-xs text-[#4B6478] whitespace-nowrap">
                        {formatDate(rep.eventDate)}
                      </td>
                      <td className="py-4 px-3 text-right text-xs tabular-nums text-[#2E495C]">
                        {formatNumber(rep.participationCount)}
                      </td>
                      <td className="py-4 px-3">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="py-4 px-3 text-right font-bold tabular-nums text-[#0E2436]">
                        {marks(rep)}
                      </td>
                      <td className="py-4 pr-5 text-right whitespace-nowrap">
                        {canEdit ? (
                          <Link
                            to={`/area/reports/${rep._id}/edit`}
                            className="inline-flex items-center gap-1 rounded-md border border-[#0D9488] bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#0D9488]/15"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" /> Edit
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelected(rep)}
                            className="text-xs font-semibold text-[#4B6478] hover:text-[#0E2436]"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!reports.length && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-[#4B6478]">
                      {noRows}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected ? `${selected.uniqueId} · Submitted ${formatDateTime(selected.submittedAt)}` : ''}
      >
        {selected && (
          <div className="space-y-4 text-sm wrap-anywhere">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={selected.status} />
              <span className="text-xs font-bold text-[#0F766E] tabular-nums">
                {selected.scores.length > 0 && marks(selected) + (ml ? ' മാർക്ക്' : ' marks')}
              </span>
              {editable(selected) && <Link className="text-link ml-auto" to={'/area/reports/' + selected._id + '/edit'}>
                <Edit3 size={15} /> {ml ? 'തിരുത്തുക' : 'Edit report'}
              </Link>}
            </div>

            {selected.rejectionReason && (
              <div className="rounded-lg border border-[#FDA4AF] bg-[#FFE4E6] p-3.5 text-xs text-[#9F1239]">
                <strong>Rejection Reason:</strong> {selected.rejectionReason}
              </div>
            )}
            {selected.revisionNotes && (
              <div className="rounded-lg border border-[#FCD34D] bg-[#FEF3C7] p-3.5 text-xs text-[#92400E]">
                <strong>Revision Needed:</strong> {selected.revisionNotes}
              </div>
            )}
            {selected.adminFeedback && !selected.rejectionReason && !selected.revisionNotes && (
              <div className="rounded-lg border border-[#5EEAD4] bg-[#CCFBF1]/45 p-3.5 text-xs text-[#0F5E59]">
                <strong>Evaluator Feedback:</strong> {selected.adminFeedback}
              </div>
            )}

            <p className="text-[#2E495C] leading-relaxed">{selected.description}</p>
            <div className="grid grid-cols-2 gap-3 border-t border-[#CFE3E0] pt-4 text-xs">
              <div><strong className="text-[#4B6478] block">Venue</strong>{selected.venue}</div>
              <div><strong className="text-[#4B6478] block">Organizers</strong>{selected.organizers}</div>
            </div>

            {selected.scores?.length > 0 && (
              <div className="border-t border-[#CFE3E0] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B6478] mb-2">
                  Awarded Criterion Breakdown
                </h3>
                <div className="space-y-1.5">
                  {selected.scores.map((sc) => (
                    <div key={sc._id} className="flex justify-between rounded-md bg-white/48 px-3 py-2 text-xs">
                      <span className="font-semibold text-[#0E2436]">{sc.criterionKey.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-[#0F766E] tabular-nums">{sc.pointsAwarded} / {sc.maxPoints}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selected.evidence?.length > 0 && (
              <div className="border-t border-[#CFE3E0] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B6478] mb-2">
                  Attached Evidence ({selected.evidence.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selected.evidence.map((ev) => (
                    <div key={ev.filename} className="overflow-hidden rounded-xl border border-[#CFE3E0] bg-white/75">
                      {ev.mediaType === 'image' ? (
                        <a href={assetUrl(ev.url)} target="_blank" rel="noreferrer" className="block">
                          <img src={assetUrl(ev.url)} alt={ev.originalName} className="aspect-video w-full object-cover" />
                        </a>
                      ) : ev.mediaType === 'video' ? (
                        <video src={assetUrl(ev.url)} controls playsInline preload="metadata" className="aspect-video w-full bg-[#0E2436]" />
                      ) : (
                        <a href={assetUrl(ev.url)} target="_blank" rel="noreferrer" className="aspect-video flex flex-col items-center justify-center p-3 text-center">
                          <FileText className="h-7 w-7 text-[#0E2436]" aria-hidden="true" />
                        </a>
                      )}
                      <a
                        href={assetUrl(ev.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] truncate hover:underline"
                      >
                        <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{ev.originalName}</span>
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </AreaShell>
  );
}
