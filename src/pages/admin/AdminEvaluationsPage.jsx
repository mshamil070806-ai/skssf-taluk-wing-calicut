import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, RotateCcw, Award, Star, FileText, FilePlus2, Trophy } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { apiRequest } from '../../lib/api';
import { formatDate, formatDateTime, formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

export function AdminEvaluationsPage() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [reports, setReports] = useState([]);
  const [areas, setAreas] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [sendOpen, setSendOpen] = useState(false);
  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [rankDrafts, setRankDrafts] = useState({});
  const [scoreAreaId, setScoreAreaId] = useState('');
  const [scoreMonth, setScoreMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [totalPending, setTotalPending] = useState(0);
  const [areaScoreInputs, setAreaScoreInputs] = useState({});
  const [areaScoreNote, setAreaScoreNote] = useState('');
  const [adminReportForm, setAdminReportForm] = useState({
    areaId: '',
    title: '',
    categoryKey: 'programme_implementation',
    eventDate: new Date().toISOString().slice(0, 10),
    participationCount: '0',
    venue: '',
    organizers: 'District Committee',
    description: '',
    autoApprove: true,
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [caps, setCaps] = useState([]);
  const [reviewNote, setReviewNote] = useState('');
  const [criterionKey, setCriterionKey] = useState('');
  const [points, setPoints] = useState('');
  const [directMark, setDirectMark] = useState('');
  const [scoreComment, setScoreComment] = useState('');
  const [busy, setBusy] = useState(false);

  const loadReports = async (preserveId = null) => {
    const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
    const [res, arRes, dashRes] = await Promise.all([
      apiRequest(`/api/admin/reports${qs}`),
      apiRequest('/api/admin/areas'),
      apiRequest('/api/admin/dashboard'),
    ]);
    setReports(res.reports || []);
    setCriteria(res.criteria || []);
    setAreas(arRes.areas || []);
    setTotalPending(dashRes?.stats?.pendingReview ?? 0);
    if (dashRes?.config?.currentCycleMonth) {
      setScoreMonth((prev) => prev || dashRes.config.currentCycleMonth);
    }
    const nextRanks = {};
    (arRes.areas || []).forEach((a) => {
      nextRanks[a._id] = a.manualRank ? String(a.manualRank) : '';
    });
    setRankDrafts(nextRanks);
    setAdminReportForm((prev) => ({ ...prev, areaId: prev.areaId || arRes.areas?.[0]?._id || '' }));
    setScoreAreaId((prev) => prev || arRes.areas?.[0]?._id || '');
    const targetId = preserveId || searchParams.get('report');
    if (targetId) {
      const match = res.reports.find((r) => r._id === targetId);
      if (match) selectReport(match);
    }
  };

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
      toast('Official ranks saved and live on leaderboard!');
      setRankModalOpen(false);
      await loadReports();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickApprove = async (repId, e) => {
    e.stopPropagation();
    setBusy(true);
    try {
      await apiRequest(`/api/admin/reports/${repId}/review`, {
        method: 'POST',
        body: { decision: 'approve', feedback: 'Approved by District Admin.' },
      });
      toast('Report approved and live for voting!');
      await loadReports(repId);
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
      toast(`Official score published: ${res.totalScore.toFixed(1)} / 100.`);
      setScoreModalOpen(false);
      setAreaScoreInputs({});
      setAreaScoreNote('');
      await loadReports();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAreaScore = async () => {
    if (!scoreAreaId) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/areas/${scoreAreaId}/scores?month=${scoreMonth}`, { method: 'DELETE' });
      toast(`Cleared scores for ${scoreMonth}.`);
      setScoreModalOpen(false);
      setAreaScoreInputs({});
      await loadReports();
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
        organizers: 'District Committee',
        description: '',
        autoApprove: true,
      });
      await loadReports(res.report._id);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectReport = async (rep) => {
    setSelected(rep);
    setReviewNote(rep.adminFeedback || rep.rejectionReason || rep.revisionNotes || '');
    setDirectMark(rep.totalAwardedScore ? String(rep.totalAwardedScore) : '');
    setCriterionKey(rep.categoryKey || 'programme_implementation');
    setPoints('');
    setScoreComment('');
    try {
      const res = await apiRequest(`/api/admin/reports/${rep._id}/caps`);
      setCaps(res.caps || []);
    } catch {
      setCaps([]);
    }
  };

  const handleMarkDecision = async (decision, includeMark = true) => {
    if (!selected) return;
    setBusy(true);
    try {
      const payload = { decision, feedback: reviewNote };
      if (decision === 'approve' && includeMark) {
        if (directMark === '') {
          toast('Enter a mark number first, or click "Approve Only".', 'info');
          setBusy(false);
          return;
        }
        const num = Number(directMark);
        if (Number.isNaN(num) || num < 0) {
          toast('Enter a valid non-negative mark.', 'error');
          setBusy(false);
          return;
        }
        payload.mark = num;
      }
      const res = await apiRequest(`/api/admin/reports/${selected._id}/mark`, {
        method: 'POST',
        body: payload,
      });
      toast(
        decision === 'reject'
          ? 'Project rejected.'
          : includeMark
            ? `Approved! ${res.markAwarded} marks added to live rank board.`
            : 'Approved and published for voting!'
      );
      if (res.report) setSelected(res.report);
      await loadReports(selected._id);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadReports().catch((err) => toast(err.message, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleReview = async (decision) => {
    if (!selected) return;
    if ((decision === 'revision' || decision === 'reject') && !reviewNote.trim()) {
      toast('Enter a short note explaining what needs to be changed.', 'info');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest(`/api/admin/reports/${selected._id}/review`, {
        method: 'POST',
        body: { decision, feedback: reviewNote, reason: reviewNote },
      });
      toast(`Report marked ${decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'for revision'}.`);
      if (res.report) setSelected(res.report);
      await loadReports(selected._id);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBestActivity = async () => {
    if (!selected) return;
    try {
      const res = await apiRequest(`/api/admin/reports/${selected._id}/best-activity`, { method: 'POST' });
      toast('Selected as Best Activity of the Month.');
      if (res.report) setSelected((prev) => ({ ...prev, isBestActivityOfMonth: true, bestActivityMonth: res.report.bestActivityMonth }));
      await loadReports(selected._id);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  void caps;
  void criterionKey;
  void points;
  void scoreComment;

  const pendingCount = totalPending;

  return (
    <AdminShell
      title="Projects, reports & marking"
      subtitle="Watch photos & videos, click OK to approve and give marks (or Reject) — rank board updates automatically"
      pendingCount={pendingCount}
      headerActions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRankModalOpen(true)}
            className="btn-civic inline-flex items-center gap-2 rounded-xl bg-[#0E2436] px-4 py-2 text-xs font-bold text-white hover:bg-[#134054]"
          >
            <Trophy className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            Assign Ranks
          </button>
          <button
            type="button"
            onClick={() => setScoreModalOpen(true)}
            className="btn-civic inline-flex items-center gap-2 rounded-xl border border-[#0D9488] bg-white/80 px-4 py-2 text-xs font-bold text-[#0F766E] hover:bg-[#0D9488] hover:text-white"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Set Score
          </button>
          <button
            type="button"
            onClick={() => setSendOpen(true)}
            className="liquid-btn-coral btn-civic inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            Send Report
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            ['all', 'All Reports'],
            ['submitted', 'Pending Review'],
            ['revision_requested', 'Revision Requested'],
            ['approved', 'Approved'],
            ['rejected', 'Rejected'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                statusFilter === key
                  ? 'bg-[#0E2436] text-white border-[#0E2436]'
                  : 'bg-white text-[#4B6478] border-[#CFE3E0] hover:border-[#0E2436]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Queue */}
          <div className="xl:col-span-5 liquid-glass-strong specular-edge rounded-2xl overflow-hidden max-h-[76vh] overflow-y-auto">
            <div className="divide-y divide-[#CFE3E0]">
              {reports.map((rep) => {
                const isActive = selected?._id === rep._id;
                return (
                  <div
                    key={rep._id}
                    className={`flex items-stretch transition-colors ${
                      isActive ? 'bg-[#0E2436] text-white' : 'hover:bg-white/48'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectReport(rep)}
                      className="flex-1 min-w-0 text-left px-5 py-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-[11px] font-semibold ${isActive ? 'text-[#5EEAD4]' : 'text-[#0F766E]'}`} translate="no">
                          {rep.uniqueId}
                        </span>
                        <StatusBadge status={rep.status} />
                      </div>
                      <p className={`mt-1.5 text-sm font-bold leading-snug ${isActive ? 'text-white' : 'text-[#0E2436]'}`}>
                        {rep.title}
                      </p>
                      <div className={`mt-1.5 flex items-center justify-between text-xs ${isActive ? 'text-white/75' : 'text-[#4B6478]'}`}>
                        <span className="truncate">{rep.areaId?.name}</span>
                        <span className="tabular-nums font-semibold shrink-0 ml-2">
                          {formatNumber(rep.totalAwardedScore, 1)} pts
                        </span>
                      </div>
                    </button>
                        {rep.status !== 'approved' && (
                      <div className="flex items-center pr-4">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleQuickApprove(rep._id, e)}
                          className="rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0D9488] disabled:opacity-60"
                        >
                          Approve
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!reports.length && (
                <div className="p-10 text-center text-sm text-[#4B6478]">
                  No reports match this filter.
                </div>
              )}
            </div>
          </div>

          {/* Right Inspection & Scoring Console */}
          <div className="xl:col-span-7">
            {!selected ? (
              <div className="liquid-glass-strong specular-edge rounded-2xl p-12 text-center text-sm text-[#4B6478]">
                Select any activity report from the queue to inspect evidence, approve/reject, and award points.
              </div>
            ) : (
              <div className="liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
                <div className="bg-[#0E2436] text-white px-6 py-5 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#5EEAD4] font-mono" translate="no">
                      {selected.uniqueId} · {selected.areaId?.name}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">
                      {selected.title}
                    </h2>
                    <p className="mt-1 text-xs text-white/70">
                      Event: {formatDate(selected.eventDate)} · Submitted {formatDateTime(selected.submittedAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={selected.status} />
                    {selected.status === 'approved' && (
                      <button
                        type="button"
                        onClick={handleBestActivity}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                          selected.isBestActivityOfMonth
                            ? 'bg-[#FF6B57] text-white'
                            : 'bg-white/10 text-[#FFABA0] hover:bg-[#FF6B57] hover:text-white'
                        }`}
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        {selected.isBestActivityOfMonth ? 'Best Activity' : 'Crown Best Activity'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  {/* Details */}
                  <div className="space-y-3 text-sm">
                    <p className="text-[#2E495C] leading-relaxed">{selected.description}</p>
                    {selected.impactSummary && (
                      <p className="rounded-lg bg-white/48 px-4 py-2.5 text-xs text-[#10283B]">
                        <strong>Impact:</strong> {selected.impactSummary}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#CFE3E0]">
                      <div><span className="text-[#4B6478] block">Participants</span><strong className="tabular-nums">{formatNumber(selected.participationCount)}</strong></div>
                      <div><span className="text-[#4B6478] block">Venue</span><strong>{selected.venue}</strong></div>
                      <div><span className="text-[#4B6478] block">Organizers</span><strong>{selected.organizers}</strong></div>
                    </div>
                  </div>

                  {/* Submitted Photos & Videos */}
                  {selected.evidence?.length > 0 && (
                    <div className="border-t border-[#CFE3E0] pt-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B6478] mb-3">
                        Photos, Videos &amp; Files ({selected.evidence.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selected.evidence.map((ev) => (
                          <div
                            key={ev.filename}
                            className="overflow-hidden rounded-xl border border-[#CFE3E0] bg-white/70"
                          >
                            {ev.mediaType === 'image' ? (
                              <a href={ev.url} target="_blank" rel="noreferrer" className="block group">
                                <img src={ev.url} alt={ev.originalName} className="aspect-video w-full object-cover group-hover:scale-105 transition-transform" />
                              </a>
                            ) : ev.mediaType === 'video' ? (
                              <video src={ev.url} controls preload="metadata" className="aspect-video w-full bg-[#0E2436]" />
                            ) : (
                              <a href={ev.url} target="_blank" rel="noreferrer" className="aspect-video flex flex-col items-center justify-center p-3 text-center hover:bg-white">
                                <FileText className="h-7 w-7 text-[#0E2436]" aria-hidden="true" />
                                <span className="mt-1.5 text-[11px] font-semibold truncate w-full">{ev.originalName}</span>
                              </a>
                            )}
                            <a href={ev.url} target="_blank" rel="noreferrer" className="block px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] truncate hover:underline">
                              {ev.originalName} ({ev.mediaType.toUpperCase()})
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Simple 1-Step Approve / Give Mark (OK) / Reject Panel */}
                  <div className="border-t border-[#CFE3E0] pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#0E2436]">
                        <Award className="h-5 w-5 text-[#0D9488]" aria-hidden="true" />
                        Approve, Mark or Reject
                      </h3>
                      <span className="rounded-full bg-[#0D9488]/14 px-3 py-1 text-xs font-bold text-[#0F766E] tabular-nums">
                        Current Mark: {formatNumber(selected.totalAwardedScore, 1)}
                      </span>
                    </div>

                    <div className="rounded-2xl border border-[#0D9488]/35 bg-[#F0FDFA]/80 p-4 sm:p-5 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-4">
                          <label htmlFor="direct-mark" className="block text-xs font-bold text-[#10283B] mb-1">
                            Mark to Award
                          </label>
                          <input
                            id="direct-mark"
                            type="number"
                            step="0.5"
                            min="0"
                            value={directMark}
                            onChange={(e) => setDirectMark(e.target.value)}
                            placeholder="e.g., 10, 25, 50…"
                            className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-base font-bold text-[#0E2436] tabular-nums bg-white"
                          />
                        </div>
                        <div className="sm:col-span-8">
                          <label htmlFor="review-note" className="block text-xs font-bold text-[#10283B] mb-1">
                            Comment / Reason (optional)
                          </label>
                          <input
                            id="review-note"
                            type="text"
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder="Good initiative / reason if rejecting…"
                            className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm bg-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleMarkDecision('approve', true)}
                          className="liquid-btn-coral btn-civic inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          OK · Approve &amp; Give Mark
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleMarkDecision('approve', false)}
                          className="btn-civic inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0F5E59] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Approve Only
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReview('revision')}
                          className="btn-civic inline-flex items-center gap-1.5 rounded-xl border border-[#FCD34D] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#92400E] hover:bg-[#FDE68A] disabled:opacity-60"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          Request Revision
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleMarkDecision('reject', false)}
                          className="btn-civic inline-flex items-center gap-1.5 rounded-xl bg-[#BE123C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#9F1239] disabled:opacity-60"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                      <p className="text-[11px] text-[#4B6478]">
                        Clicking <strong>OK · Approve &amp; Give Mark</strong> immediately approves the project, adds the marks to this committee&apos;s total, and updates the live rank board on the Home page.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send / Add Activity Report" subtitle="Record and notify an Area Committee with a new official report" widthClass="max-w-2xl">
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

      <Modal open={scoreModalOpen} onClose={() => setScoreModalOpen(false)} title="Set Official Area Score" subtitle="Only District Admin can set or update leaderboard scores (100-point max)" widthClass="max-w-2xl">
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

      <Modal open={rankModalOpen} onClose={() => setRankModalOpen(false)} title="Assign Official Ranks" subtitle="Give any committee Rank #1, #2, #3, … directly (leave blank for automatic/unranked)" widthClass="max-w-lg">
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
    </AdminShell>
  );
}
