import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Award, CheckCircle2, ClipboardCheck, FilePlus2, FileText,
  RefreshCw, RotateCcw, Search, Star, Trophy, XCircle,
} from 'lucide-react';
import { AdminShell } from './AdminShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { apiRequest, assetUrl } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { useLiveData } from '../../lib/useLiveData';
import { useToast } from '../../context/ToastContext';
import { refreshNotifications } from '../../components/ui/NotificationBell';

const filters = [
  ['submitted', 'Pending review'],
  ['revision_requested', 'Awaiting changes'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['all', 'All reports'],
];

function Evidence({ files }) {
  if (!files?.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold text-pine">Attachments ({files.length})</h3>
      <div className={'grid gap-3 ' + (files.length > 1 ? 'sm:grid-cols-2' : '')}>
        {files.map(file => (
          <figure key={file.filename} className="min-w-0 overflow-hidden rounded-xl border border-[#dde6e2]">
            {file.mediaType === 'image' && (
              <a href={assetUrl(file.url)} target="_blank" rel="noreferrer" className="block bg-[#f0f6f2]">
                <img src={assetUrl(file.url)} alt={file.caption || file.originalName} loading="lazy"
                  className="mx-auto max-h-72 w-full object-contain" />
              </a>
            )}
            {file.mediaType === 'video' && (
              <video src={assetUrl(file.url)} controls preload="metadata" className="max-h-72 w-full bg-ink" />
            )}
            <figcaption className="px-3 py-2.5 text-xs">
              <a href={assetUrl(file.url)} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-semibold text-leaf hover:underline">
                {file.mediaType === 'pdf' && <FileText size={20} className="shrink-0" aria-hidden="true" />}
                {file.originalName}
              </a>
              {file.caption && <p className="mt-1 text-muted">{file.caption}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function ReviewForm({ report, criteria, onSaved, reload }) {
  const { toast } = useToast();
  const [mark, setMark] = useState(report.scores.length ? String(report.totalAwardedScore) : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const author = report.submittedBy;
  const committee = report.areaId;
  const approved = report.status === 'approved';
  const category = criteria.find(c => c.key === report.categoryKey);
  const hasBreakdown = report.scores.some(entry => entry.criterionKey !== report.categoryKey);

  async function review(decision, withMark = false, replaceScores = false) {
    setError(null);
    const approving = decision === 'approve';
    if (withMark && (!mark.trim() || !Number.isFinite(Number(mark)) || Number(mark) < 0 || Number(mark) > 10000)) {
      setError({ message: 'Enter a mark between 0 and 10,000.' });
      return;
    }
    if (decision === 'revision' && !note.trim()) {
      setError({ message: 'Describe the changes the author should make.' });
      return;
    }
    if (!replaceScores && ((!approving && report.scores.length) || (withMark && hasBreakdown))) {
      setConfirm({ decision, withMark });
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest('/api/admin/reports/' + report._id + '/review', {
        method: 'POST',
        body: {
          decision, feedback: note.trim(), expectedUpdatedAt: report.updatedAt, replaceScores,
          ...(withMark ? { mark: Number(mark) } : {}),
        },
      });
      toast(approving
        ? (withMark ? 'Approved with ' + result.markAwarded + ' marks.' : 'Report approved.')
        : decision === 'revision' ? 'Changes requested.' : 'Report rejected.');
      refreshNotifications();
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function chooseBestActivity() {
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/admin/reports/' + report._id + '/best-activity', { method: 'POST' });
      toast('Selected as best activity of the month.');
      reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-[#dde6e2] bg-white text-sm wrap-anywhere">
      <header className="bg-pine px-5 py-5 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#c6eedc]" translate="no">{report.uniqueId}</span>
          <StatusBadge status={report.status} />
        </div>
        <h2 className="mt-3 font-display text-2xl font-semibold leading-tight">{report.title}</h2>
        {report.titleMl && <p className="mt-1 font-ml">{report.titleMl}</p>}
        <p className="mt-2 text-xs text-white/80">Submitted {formatDateTime(report.submittedAt)}</p>
      </header>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          {author ? (
            <Link to={'/admin/users?user=' + author._id} className="text-base font-bold text-leaf hover:underline">
              {author.name}
            </Link>
          ) : <strong>Deleted account</strong>}
          <p>{committee?.name || 'Individual submission'}</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>{author?.email}</span>
            <span>{author?.phone}</span>
          </div>
        </div>
        <div className="space-y-2">
          <p className="font-semibold text-pine">{category?.label} · {formatDate(report.eventDate)}</p>
          <p className="whitespace-pre-line leading-relaxed">{report.description}</p>
          {report.impactSummary && <p className="whitespace-pre-line leading-relaxed">{report.impactSummary}</p>}
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3 text-xs">
          <div><dt className="text-muted">Participants</dt><dd className="font-semibold">{report.participationCount}</dd></div>
          <div><dt className="text-muted">Venue</dt><dd className="font-semibold">{report.venue}</dd></div>
          <div><dt className="text-muted">Organizers</dt><dd className="font-semibold">{report.organizers}</dd></div>
        </dl>
        <Evidence files={report.evidence} />
        {approved && committee && (
          <button type="button" disabled={busy || report.isBestActivityOfMonth} onClick={chooseBestActivity}
            className="inline-flex items-center gap-2 font-semibold text-amber-800 hover:underline">
            <Star size={16} aria-hidden="true" />
            {report.isBestActivityOfMonth ? 'Best activity of the month' : 'Select as best activity of the month'}
          </button>
        )}
        <section className="border-t border-[#dde6e2] pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-pine">Review decision</h3>
            {report.scores.length > 0 && <span className="font-bold text-leaf">Current marks · {report.totalAwardedScore}</span>}
          </div>
          {report.adminFeedback && (
            <div className="mb-4 text-muted">
              <p className="text-xs font-semibold">Previous feedback</p>
              <p className="whitespace-pre-line">{report.adminFeedback}</p>
            </div>
          )}
          <p className="mb-4 text-xs leading-relaxed text-muted">
            {committee
              ? 'Approval publishes this committee report and its attachments. Awarded marks count toward the rankings.'
              : 'The report and attachments stay private. The author’s name and marks can appear in the rankings.'}
          </p>

          <fieldset disabled={busy} className="space-y-4">
            <div className="flex flex-wrap items-start gap-3">
              <div className="w-28">
                <label htmlFor="direct-mark" className="mb-1 block text-sm font-bold">Marks</label>
                <input id="direct-mark" type="number" inputMode="decimal" min="0" max="10000" step="0.01"
                  value={mark} onChange={e => setMark(e.target.value)} placeholder="0"
                  className="liquid-input w-full rounded-lg px-3 py-2 text-base font-bold tabular-nums" />
              </div>
              <div className="min-w-[150px] flex-1">
                <label htmlFor="review-note" className="mb-1 block text-sm font-bold">Feedback</label>
                <textarea id="review-note" maxLength={1200} value={note} onChange={e => setNote(e.target.value)}
                  rows={2} placeholder="Required to request changes" className="liquid-input w-full rounded-lg px-3 py-2" />
              </div>
            </div>
            {error && (
              <p role="alert" className="text-rose-800">
                {error.message} {error.status === 409 && (
                  <button type="button" className="font-bold underline" onClick={reload}>Reload report</button>
                )}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => review('approve', true)}
                className="liquid-btn-coral inline-flex items-center gap-2 rounded-lg px-4 py-2.5 font-bold disabled:opacity-60">
                <CheckCircle2 size={16} aria-hidden="true" />
                {approved ? 'Save marks' : 'Approve & award marks'}
              </button>
              {!approved && (
                <button type="button" onClick={() => review('approve')}
                  className="rounded-lg border border-[#b8d5c6] px-4 py-2.5 font-semibold text-leaf hover:bg-[#eef6f0]">
                  Approve only
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <button type="button" onClick={() => review('revision')}
                className="inline-flex items-center gap-1.5 py-2 font-semibold text-amber-800 hover:underline">
                <RotateCcw size={15} aria-hidden="true" /> Request changes
              </button>
              <button type="button" onClick={() => review('reject')}
                className="inline-flex items-center gap-1.5 py-2 font-semibold text-rose-800 hover:underline">
                <XCircle size={15} aria-hidden="true" /> Reject
              </button>
            </div>
          </fieldset>
        </section>
      </div>
      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title="Replace existing marks?" widthClass="max-w-md">
        <p className="text-sm">
          {confirm?.withMark
            ? 'This replaces the score breakdown with a single mark of ' + mark + '.'
            : 'This removes the awarded marks from the report and updates the rankings.'}
        </p>
        <div className="mt-5 flex justify-end gap-4 text-sm font-bold">
          <button type="button" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
          <button type="button" disabled={busy} onClick={() => review(confirm.decision, confirm.withMark, true)}
            className="rounded-lg bg-rose-800 px-4 py-2 text-white">
            {confirm?.withMark ? 'Replace marks' : 'Remove marks and continue'}
          </button>
        </div>
      </Modal>
    </article>
  );
}

// Keep a stable snapshot while the reviewer types. The server compares its
// updatedAt with the saved version in case the author submits another edit.
function ReportDetail({ id, criteria, onSaved }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const reload = () => setVersion(v => v + 1);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setReport(null);
    apiRequest('/api/admin/reports/' + encodeURIComponent(id), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setReport(data.report); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [id, version]);

  if (error) return (
    <p role="alert" className="py-6 text-sm text-rose-800">
      {error} <button type="button" className="font-bold underline" onClick={reload}>Retry</button>
    </p>
  );
  return report
    ? <ReviewForm report={report} criteria={criteria} onSaved={onSaved} reload={reload} />
    : <p role="status" className="py-6 text-center text-sm text-muted">Loading report…</p>;
}

export function AdminEvaluationsPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const { data, error, refresh } = useLiveData('/api/admin/reports?view=queue', 15000);
  const selected = /^[a-f\d]{24}$/i.test(params.get('report')) ? params.get('report') : null;
  const status = filters.some(([key]) => key === params.get('status')) ? params.get('status') : 'submitted';
  const reports = data?.reports || [];
  const counts = { all: reports.length };
  for (const report of reports) counts[report.status] = (counts[report.status] || 0) + 1;
  const query = search.trim().toLowerCase();
  const matches = reports.filter(rep =>
    (status === 'all' || status === rep.status) &&
    [rep.title, rep.submittedBy?.name, rep.areaId?.name, rep.uniqueId].some(field => field?.toLowerCase().includes(query))
  );

  function selectReport(report) {
    setParams(report ? { status, report } : { status }, { replace: Boolean(selected) });
    window.scrollTo(0, 0);
  }

  return (
    <AdminShell title="Review reports" pendingCount={counts.submitted || 0}
      headerActions={
        <button type="button" onClick={refresh} aria-label="Refresh reports" title="Refresh reports"
          className="grid h-10 w-10 place-items-center rounded-full border border-[#dde6e2] text-pine hover:bg-[#eef6f0]">
          <RefreshCw size={17} aria-hidden="true" />
        </button>
      }
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-800">
          {error} <button type="button" onClick={refresh} className="font-bold underline">Retry</button>
        </p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)]">
        <div className={selected ? 'hidden xl:block' : ''}>
          <div className="overflow-hidden rounded-2xl border border-[#dde6e2] bg-white">
            <div className="space-y-3 border-b border-[#dde6e2] p-4">
              <label className="relative block">
                <Search size={17} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
                <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                  aria-label="Search reports" placeholder="Project, author or committee"
                  className="liquid-input w-full rounded-lg py-2.5 pl-10 pr-3 text-sm" />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {filters.map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={status === key}
                    onClick={() => setParams({ status: key }, { replace: true })}
                    className={'rounded-lg px-3 py-2 text-xs font-semibold transition-colors ' +
                      (status === key ? 'bg-pine text-white' : 'bg-[#f0f6f2] text-pine hover:bg-[#dcece0]')}>
                    {label} {counts[key] ?? 0}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-[#dde6e2] xl:max-h-[62dvh] xl:overflow-y-auto">
              {matches.map(rep => {
                const photo = rep.evidence?.find(file => file.mediaType === 'image');
                return (
                  <button key={rep._id} type="button" onClick={() => selectReport(rep._id)}
                    aria-current={selected === rep._id ? 'true' : undefined}
                    className={'flex w-full items-center gap-3 border-l-4 px-4 py-4 text-left ' +
                      (selected === rep._id ? 'border-leaf bg-[#eef6f0]' : 'border-transparent hover:bg-[#f0f6f2]')}>
                    {photo ? (
                      <img src={assetUrl(photo.url)} loading="lazy" alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-[#eef6f0] text-leaf">
                        <FileText size={22} aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-bold text-pine wrap-anywhere">{rep.title}</span>
                      <span className="mt-1 block truncate text-sm">{rep.submittedBy?.name || 'Deleted account'}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">{rep.areaId?.name || 'Individual'} · {formatDate(rep.submittedAt)}</span>
                      {status === 'all' && <span className="mt-2 block"><StatusBadge status={rep.status} /></span>}
                    </span>
                    {rep.status === 'approved' && (
                      <span className="text-sm font-bold text-leaf">{rep.hasMarks ? rep.totalAwardedScore : 'Unmarked'}</span>
                    )}
                  </button>
                );
              })}
              {!matches.length && (
                <p role="status" className="p-8 text-center text-sm text-muted">
                  {!data ? (error ? 'Reports unavailable.' : 'Loading reports…') : !query && status === 'submitted'
                    ? 'No reports awaiting review.' : 'No matching reports.'}
                </p>
              )}
            </div>
          </div>
          {data?.areas?.length > 0 && (
            <CommitteeTools areas={data.areas} criteria={data.criteria} currentMonth={data.currentCycleMonth}
              refresh={refresh} openReport={report => setParams({ status: 'all', report })} />
          )}
        </div>
        {selected ? (
          <div className="min-w-0">
            <button type="button" onClick={() => selectReport(null)}
              className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-leaf hover:underline">
              <ArrowLeft size={16} aria-hidden="true" /> Back to reports
            </button>
            <ReportDetail key={selected} id={selected} criteria={data?.criteria || []}
              onSaved={() => { refresh(); selectReport(null); }} />
          </div>
        ) : (
          <div className="hidden min-h-80 flex-col items-center justify-center rounded-2xl border border-[#dde6e2] bg-white p-10 text-center xl:flex">
            <ClipboardCheck size={40} className="mb-3 text-leaf" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-pine">Select a report</h2>
            <p className="mt-2 max-w-xs text-sm text-muted">Review the work and attachments, then award marks or request changes.</p>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function CommitteeTools({ areas, criteria, currentMonth, refresh, openReport }) {
  const { toast } = useToast();
  const [sendOpen, setSendOpen] = useState(false);
  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [rankDrafts, setRankDrafts] = useState({});
  const [scoreAreaId, setScoreAreaId] = useState(areas[0]._id);
  const [scoreMonth, setScoreMonth] = useState(currentMonth);
  const [areaScoreInputs, setAreaScoreInputs] = useState({});
  const [areaScoreNote, setAreaScoreNote] = useState('');
  const [adminReportForm, setAdminReportForm] = useState({
    areaId: areas[0]._id,
    title: '',
    categoryKey: 'programme_implementation',
    eventDate: new Date().toISOString().slice(0, 10),
    participationCount: '0',
    venue: '',
    organizers: 'Twalaba Wing',
    description: '',
    autoApprove: true,
  });
  const [busy, setBusy] = useState(false);

  const handleSaveRanks = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const assignments = areas.map((a) => ({
        areaId: a._id,
        manualRank: rankDrafts[a._id] === '' ? null : Number(rankDrafts[a._id]),
      }));
      await apiRequest('/api/admin/rankings/assign', {
        method: 'POST',
        body: { assignments },
      });
      toast('Committee rankings updated.');
      setRankModalOpen(false);
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDirectAreaScore = async (e) => {
    e.preventDefault();
    if (!scoreAreaId) return;
    setBusy(true);
    try {
      const res = await apiRequest(`/api/admin/areas/${scoreAreaId}/scores`, {
        method: 'POST',
        body: { month: scoreMonth, scores: areaScoreInputs, comment: areaScoreNote },
      });
      toast(`Published official score of ${res.totalScore.toFixed(1)} / 100.`);
      setScoreModalOpen(false);
      setAreaScoreInputs({});
      setAreaScoreNote('');
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAreaScore = async () => {
    if (!scoreAreaId || !window.confirm('Clear official committee marks for ' + scoreMonth + '?')) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/areas/${scoreAreaId}/scores?month=${scoreMonth}`, { method: 'DELETE' });
      toast(`Cleared scores for ${scoreMonth}.`);
      setScoreModalOpen(false);
      setAreaScoreInputs({});
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSendReport = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/api/admin/reports', {
        method: 'POST',
        body: adminReportForm,
      });
      toast(`Report ${res.report.uniqueId} sent to committee.`);
      setSendOpen(false);
      setAdminReportForm({
        areaId: areas[0]?._id || '',
        title: '',
        categoryKey: 'programme_implementation',
        eventDate: new Date().toISOString().slice(0, 10),
        participationCount: '0',
        venue: '',
        organizers: 'Twalaba Wing',
        description: '',
        autoApprove: true,
      });
      refresh();
      openReport(res.report._id);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };


  function openRanks() {
    setRankDrafts(Object.fromEntries(areas.map(a => [a._id, a.manualRank ? String(a.manualRank) : ''])));
    setRankModalOpen(true);
  }

  return (
    <div className="mt-5">
      <h2 className="text-sm font-bold text-pine">Committee tools</h2>
      <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-leaf">
        <button type="button" onClick={openRanks} className="inline-flex items-center gap-1.5 py-2 hover:underline">
          <Trophy size={15} aria-hidden="true" /> Assign ranks
        </button>
        <button type="button" onClick={() => setScoreModalOpen(true)} className="inline-flex items-center gap-1.5 py-2 hover:underline">
          <Award size={15} aria-hidden="true" /> Set score
        </button>
        <button type="button" onClick={() => setSendOpen(true)} className="inline-flex items-center gap-1.5 py-2 hover:underline">
          <FilePlus2 size={15} aria-hidden="true" /> Send report
        </button>
      </div>

      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send a committee report" subtitle="Record and notify an Area Committee with a new official report" widthClass="max-w-2xl">
        <form onSubmit={handleAdminSendReport} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Area Committee *</label>
              <select required value={adminReportForm.areaId} onChange={(e) => setAdminReportForm({ ...adminReportForm, areaId: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-semibold">
                {areas.map((a) => (
                  <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Category *</label>
              <select value={adminReportForm.categoryKey} onChange={(e) => setAdminReportForm({ ...adminReportForm, categoryKey: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs">
                {criteria.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#10283B] mb-1">Report Title *</label>
            <input required value={adminReportForm.title} onChange={(e) => setAdminReportForm({ ...adminReportForm, title: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Event Date *</label>
              <input type="date" required value={adminReportForm.eventDate} onChange={(e) => setAdminReportForm({ ...adminReportForm, eventDate: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Participants *</label>
              <input type="number" min={0} required value={adminReportForm.participationCount} onChange={(e) => setAdminReportForm({ ...adminReportForm, participationCount: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Venue *</label>
              <input required value={adminReportForm.venue} onChange={(e) => setAdminReportForm({ ...adminReportForm, venue: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#10283B] mb-1">Description *</label>
            <textarea required rows={3} minLength={8} value={adminReportForm.description} onChange={(e) => setAdminReportForm({ ...adminReportForm, description: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#10283B]">
            <input type="checkbox" checked={adminReportForm.autoApprove} onChange={(e) => setAdminReportForm({ ...adminReportForm, autoApprove: e.target.checked })} />
            Mark Approved immediately (ready for scoring)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSendOpen(false)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
            <button type="submit" disabled={busy} className="liquid-btn-coral rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60">{busy ? 'Sending…' : 'Send Report'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={scoreModalOpen} onClose={() => setScoreModalOpen(false)} title="Committee marks" subtitle="Set the monthly committee score out of 100." widthClass="max-w-2xl">
        <form onSubmit={handleDirectAreaScore} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Area Committee *</label>
              <select required value={scoreAreaId} onChange={(e) => setScoreAreaId(e.target.value)} className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-semibold">
                {areas.map((a) => (
                  <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Month *</label>
              <input type="month" required value={scoreMonth} onChange={(e) => setScoreMonth(e.target.value)} className="liquid-input w-full rounded-xl px-3 py-2 text-xs tabular-nums" />
            </div>
          </div>

          <div className="divide-y divide-[#0E2436]/8 rounded-xl border border-[#CFE3E0] bg-white/60 overflow-hidden">
            {criteria.map((c) => (
              <div key={c.key} className="px-4 py-2.5 grid grid-cols-12 gap-3 items-center">
                <div className="col-span-8">
                  <p className="text-xs font-bold text-[#0E2436]">{c.label}</p>
                  <p className="font-ml text-[11px] text-[#4B6478]">{c.labelMl}</p>
                </div>
                <div className="col-span-4 flex items-center gap-1.5 justify-end">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={c.maxPoints}
                    placeholder="0"
                    value={areaScoreInputs[c.key] ?? ''}
                    onChange={(e) => setAreaScoreInputs((prev) => ({ ...prev, [c.key]: e.target.value }))}
                    className="liquid-input w-20 rounded-lg px-2 py-1 text-xs font-bold text-right tabular-nums"
                  />
                  <span className="text-[11px] text-[#4B6478] w-9 tabular-nums">/ {c.maxPoints}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-[#4B6478]">Entered total</span>
            <strong className="font-display text-lg text-[#0F766E] tabular-nums">
              {criteria.reduce((s, c) => s + (Number(areaScoreInputs[c.key]) || 0), 0).toFixed(1)} / 100
            </strong>
          </div>

          <input
            type="text"
            value={areaScoreNote}
            onChange={(e) => setAreaScoreNote(e.target.value)}
            placeholder="Evaluation remark / reason (logged in audit history)…"
            className="liquid-input w-full rounded-xl px-3 py-2 text-xs"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button type="button" disabled={busy} onClick={handleClearAreaScore} className="rounded-xl border border-[#FDA4AF] bg-[#FFE4E6]/70 px-3.5 py-2 text-xs font-bold text-[#9F1239] hover:bg-[#FFE4E6]">
              Clear Month Score
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setScoreModalOpen(false)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
              <button type="submit" disabled={busy} className="liquid-btn-coral rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60">{busy ? 'Saving…' : 'Publish Score'}</button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal open={rankModalOpen} onClose={() => setRankModalOpen(false)} title="Committee rankings" subtitle="Leave the rank blank for automatic ranking by marks." widthClass="max-w-lg">
        <form onSubmit={handleSaveRanks} className="space-y-4 text-sm">
          {areas.length === 0 ? (
            <p className="text-xs text-[#4B6478]">No committees added yet. Add a committee inside Committee Management first.</p>
          ) : (
            <div className="divide-y divide-[#0E2436]/8 rounded-xl border border-[#CFE3E0] bg-white/65 overflow-hidden">
              {areas.map((a) => (
                <div key={a._id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0E2436] truncate">{a.name}</p>
                    <p className="text-[11px] text-[#4B6478]">{a.code} · {a.committeeType || 'Area Committee'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-[#4B6478]">Rank #</span>
                    <input
                      type="number"
                      min="1"
                      placeholder="Auto"
                      value={rankDrafts[a._id] ?? ''}
                      onChange={(e) => setRankDrafts((prev) => ({ ...prev, [a._id]: e.target.value }))}
                      className="liquid-input w-20 rounded-lg px-2 py-1.5 text-xs font-bold text-center tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRankModalOpen(false)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
            <button type="submit" disabled={busy || areas.length === 0} className="liquid-btn-coral rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60">
              {busy ? 'Saving…' : 'Save Official Ranks'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
