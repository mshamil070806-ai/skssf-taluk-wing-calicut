import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UploadCloud, X, FileText, Film, Image as ImageIcon, CheckCircle2 } from 'lucide-react';
import { AreaShell } from './AreaShell';
import { apiRequest, assetUrl } from '../../lib/api';
import { formatBytes } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

const ACCEPTED_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf',
];

function emptyReport() {
  return {
    title: '',
    titleMl: '',
    categoryKey: 'programme_implementation',
    eventDate: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date()),
    description: '',
    impactSummary: '',
    participationCount: '',
    organizers: '',
    venue: '',
  };
}

export function AreaSubmitReportPage() {
  const { id } = useParams();
  return <ReportForm key={id || 'new'} id={id} />;
}

function ReportForm({ id }) {
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const reportsPath = isAdmin ? '/admin/evaluations' : '/area/reports';

  const [criteria, setCriteria] = useState([]);
  const [areas, setAreas] = useState([]);
  const [maxUploadMb, setMaxUploadMb] = useState(50);
  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [form, setForm] = useState(emptyReport);
  const [existingEvidence, setExistingEvidence] = useState([]);
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [revisionNote, setRevisionNote] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/api/area/reports/options'),
      isEditing ? apiRequest(`/api/area/reports/${id}`) : null,
    ]).then(([options, result]) => {
      if (!active) return;
      const report = result?.report;
      const list = options.areas;
      const areaId = report ? report.areaId?._id : (isAdmin ? list[0]?._id : user?.areaId);
      if ((areaId || (isAdmin && !report)) && !list.some((area) => area._id === areaId)) {
        throw new Error(isAdmin ? 'Add an active committee before submitting reports.' : 'Please ask the administrator to link your account to an active committee.');
      }
      if (report && !['submitted', 'revision_requested'].includes(report.status)) {
        throw new Error('This report has already been reviewed and can no longer be edited.');
      }
      setAreas(list);
      setSelectedAreaId(areaId || '');
      setCriteria(options.criteria);
      setMaxUploadMb(options.maxUploadMb);
      if (report) {
        setForm({
          title: report.title,
          titleMl: report.titleMl || '',
          categoryKey: report.categoryKey,
          eventDate: report.eventDate.slice(0, 10),
          description: report.description,
          impactSummary: report.impactSummary || '',
          participationCount: String(report.participationCount ?? ''),
          organizers: report.organizers || '',
          venue: report.venue === '—' ? '' : report.venue,
          expectedUpdatedAt: report.updatedAt,
        });
        setExistingEvidence(report.evidence || []);
        setRevisionNote(report.revisionNotes || '');
      }
    }).catch((err) => {
      if (active) setLoadError(err.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id, isEditing, isAdmin, user?.areaId]);

  const addFiles = (picked) => {
    if (submitting) return;
    const available = 8 - files.length - existingEvidence.length;
    const valid = Array.from(picked).filter((file) => {
      if (!ACCEPTED_TYPES.includes(file.type) || file.size === 0) {
        toast(`"${file.name}" is empty or unsupported. Choose a photo, video or PDF.`, 'error');
        return false;
      }
      if (file.size > maxUploadMb * 1024 * 1024) {
        toast(`"${file.name}" exceeds ${maxUploadMb} MB. Choose a smaller file.`, 'error');
        return false;
      }
      return true;
    });
    if (valid.length > available) toast('You can attach up to 8 files. Extra files were skipped.', 'info');
    setFiles([...files, ...valid.slice(0, available)]);
  };

  const [previews, setPreviews] = useState([]);
  useEffect(() => {
    const urls = files.map((file) => ({
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
    }));
    setPreviews(urls);
    return () => {
      urls.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [files]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (isAdmin && selectedAreaId) fd.append('areaId', selectedAreaId);
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (isEditing) {
        fd.append('keepEvidence', JSON.stringify(existingEvidence.map((ev) => ev.filename)));
      }
      files.forEach((file) => fd.append('evidence', file));

      const res = await apiRequest(isEditing ? `/api/area/reports/${id}` : '/api/area/reports', {
        method: isEditing ? 'PUT' : 'POST',
        body: fd,
      });

      toast(isEditing ? 'Activity report updated and resubmitted.' : `Report ${res.report.uniqueId} submitted.`);
      setFiles([]);
      setReceipt(res.report);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || loadError) {
    return (
      <AreaShell title="Submit report">
        {loading ? <p role="status">Loading report…</p> : (
          <div role="alert" className="liquid-glass-strong rounded-2xl p-6 text-sm">
            <p>{loadError}</p>
            <div className="mt-4 flex gap-4 font-semibold text-[#08765d]">
              <Link to={reportsPath}>View reports</Link>
              <Link to={isAdmin ? '/admin/areas' : '/help'}>{isAdmin ? 'Manage committees' : 'Get help'}</Link>
            </div>
          </div>
        )}
      </AreaShell>
    );
  }

  if (receipt) {
    return (
      <AreaShell title="Report submitted" subtitle={areas.find((area) => area._id === selectedAreaId)?.name}>
        <div className="max-w-xl mx-auto liquid-glass-strong specular-edge rounded-2xl p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-[#0F766E] mx-auto" aria-hidden="true" />
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#0E2436]">
            {receipt.title}
          </h2>
          <p className="mt-2 text-sm text-[#4B6478]">
            The administrator has received your report{receipt.evidence?.length ? ` with ${receipt.evidence.length} attachment${receipt.evidence.length === 1 ? '' : 's'}` : ''}. You can edit it until review.
          </p>
          <div className="mt-6 inline-block rounded-lg border border-[#0D9488]/50 bg-[#F0FDFA] px-6 py-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
              Unique Report ID
            </span>
            <span className="font-mono text-xl font-bold text-[#0E2436]" translate="no">
              {receipt.uniqueId}
            </span>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`${reportsPath}?report=${receipt._id}`)}
              className="btn-civic rounded-lg bg-[#0E2436] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#134054]"
            >
              View report
            </button>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setFiles([]);
                setExistingEvidence([]);
                setRevisionNote('');
                setForm(emptyReport());
                navigate('/area/submit');
              }}
              className="btn-civic rounded-lg border border-[#CFE3E0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0E2436] hover:border-[#0E2436]"
            >
              Submit Another
            </button>
          </div>
        </div>
      </AreaShell>
    );
  }

  return (
    <AreaShell
      title={isEditing ? 'Edit report' : 'Submit report'}
      subtitle={isAdmin ? 'Record an activity for a committee' : areas[0]?.name || user.name}
    >
      <form
        onSubmit={handleSubmit}
        className="max-w-4xl liquid-glass-strong specular-edge rounded-2xl p-4 sm:p-8"
        aria-busy={submitting}
      >
        <fieldset disabled={submitting} className="min-w-0 space-y-5">
        {revisionNote && (
          <div className="rounded-lg border border-[#FCD34D] bg-[#FEF3C7]/70 px-4 py-3 text-sm text-[#92400E]">
            <strong>Admin revision note:</strong> {revisionNote}
          </div>
        )}
        {isAdmin && selectedAreaId && (
          <div className="rounded-xl border border-[#0D9488]/35 bg-[#0D9488]/8 p-4">
            <label htmlFor="rep-area-select" className="block text-xs font-bold text-[#0F766E] mb-1.5">
              Select Committee for This Report *
            </label>
              <select
                id="rep-area-select"
                disabled={isEditing}
                required
                value={selectedAreaId}
                onChange={(e) => setSelectedAreaId(e.target.value)}
                className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold"
              >
                {areas.map((a) => (
                  <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                ))}
              </select>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="min-w-0">
            <label htmlFor="rep-title" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Report title *
            </label>
            <input
              id="rep-title"
              required
              minLength={2}
              maxLength={180}
              autoComplete="off"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Campus Awareness Campaign…"
              className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="rep-title-ml" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Malayalam title (optional)
            </label>
            <input
              id="rep-title-ml"
              maxLength={220}
              autoComplete="off"
              value={form.titleMl}
              onChange={(e) => setForm({ ...form, titleMl: e.target.value })}
              placeholder="ഉദാ: വാർഡ് ബോധവത്കരണ സെമിനാർ…"
              className="font-ml w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="rep-cat" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Category
            </label>
            <select
              id="rep-cat"
              value={form.categoryKey}
              onChange={(e) => setForm({ ...form, categoryKey: e.target.value })}
              className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
            >
              {criteria.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rep-date" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Activity date *
            </label>
            <input
              id="rep-date"
              type="date"
              required
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="rep-part" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Participants
            </label>
            <input
              id="rep-part"
              type="number"
              min="0"
              inputMode="numeric"
              value={form.participationCount}
              onChange={(e) => setForm({ ...form, participationCount: e.target.value })}
              placeholder="e.g., 120…"
              className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm tabular-nums focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="rep-venue" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Venue
            </label>
            <input
              id="rep-venue"
              maxLength={300}
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="e.g., Town Hall Annex…"
              className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rep-org" className="block text-xs font-bold text-[#10283B] mb-1.5">
            Organizers
          </label>
          <input
            id="rep-org"
            maxLength={400}
            value={form.organizers}
            onChange={(e) => setForm({ ...form, organizers: e.target.value })}
            placeholder="e.g., Youth Wing, Calicut…"
            className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="rep-desc" className="block text-xs font-bold text-[#10283B] mb-1.5">
            Describe your work *
          </label>
          <textarea
            id="rep-desc"
            required
            rows={4}
            minLength={5}
            maxLength={4000}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe your project, activities, and outcomes…"
            className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="rep-impact" className="block text-xs font-bold text-[#10283B] mb-1.5">
            Outcomes
          </label>
          <textarea
            id="rep-impact"
            maxLength={1200}
            rows={2}
            value={form.impactSummary}
            onChange={(e) => setForm({ ...form, impactSummary: e.target.value })}
            placeholder="e.g., 85 families assisted, 120 saplings planted, follow-up clinic scheduled…"
            className="w-full rounded-lg border border-[#CFE3E0] bg-white/48 px-3.5 py-2.5 text-sm focus:bg-white"
          />
        </div>

        <section aria-labelledby="attachments-label">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 id="attachments-label" className="text-sm font-bold text-[#10283B]">Photos, videos and PDFs</h2>
            <span className="text-xs tabular-nums text-[#4B6478]" aria-live="polite">
              {existingEvidence.length + files.length} of 8
            </span>
          </div>
          <label
            htmlFor="rep-evidence"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addFiles(event.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#08765d]/40 bg-[#f2faf7] px-4 py-6 text-center cursor-pointer hover:border-[#08765d] focus-within:ring-2 focus-within:ring-[#08765d] transition-colors"
          >
            <span className="flex gap-3 text-[#08765d]" aria-hidden="true">
              <ImageIcon className="h-6 w-6" />
              <Film className="h-6 w-6" />
              <FileText className="h-6 w-6" />
            </span>
            <span className="mt-3 text-sm font-bold text-[#08765d]">Choose files or drop them here</span>
            <span className="mt-1 text-xs text-[#4B6478]">
              JPG, PNG, WebP, GIF, MP4, WebM, MOV or PDF · {maxUploadMb} MB each
            </span>
            <input
              id="rep-evidence"
              type="file"
              multiple
              accept={ACCEPTED_TYPES.join(',')}
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = '';
              }}
              className="sr-only"
            />
          </label>
          <p className="mt-2 text-xs text-[#4B6478]">
            {selectedAreaId
              ? 'Approved committee reports and attachments are public. Only include media you can share.'
              : 'Only you and the admin can open your files. Your name and marks appear on the scoreboard after review.'}
          </p>

          {(existingEvidence.length > 0 || previews.length > 0) && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[...existingEvidence, ...previews].map((item, idx) => {
                const name = item.originalName || item.name;
                const media = item.mediaType || item.type.split('/')[0];
                return (
                  <div key={item.url} className="overflow-hidden rounded-xl border border-[#CFE3E0] bg-white text-xs">
                    {media === 'image' ? (
                      <img src={assetUrl(item.url)} alt={name} className="aspect-video w-full object-cover" />
                    ) : media === 'video' ? (
                      <video src={assetUrl(item.url)} controls playsInline preload="metadata" className="aspect-video w-full bg-[#0E2436]" />
                    ) : (
                      <a href={assetUrl(item.url)} target="_blank" rel="noreferrer" aria-label={`Open ${name}`} className="aspect-video flex items-center justify-center bg-[#F1F5FA]">
                        <FileText className="h-8 w-8 text-[#BE123C]" aria-hidden="true" />
                      </a>
                    )}
                    <div className="flex items-center gap-2 pl-3 pr-1 py-1">
                      <span className="truncate flex-1 font-medium">{name}</span>
                      <span className="shrink-0 text-[#4B6478]">{formatBytes(item.size)}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${name}`}
                        onClick={() => {
                          if (item.filename) {
                            setExistingEvidence((prev) => prev.filter((ev) => ev.filename !== item.filename));
                          } else {
                            setFiles((prev) => prev.filter((_, index) => index !== idx - existingEvidence.length));
                          }
                        }}
                        className="p-2.5 text-[#4B6478] hover:text-[#BE123C]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        {error && (
          <div role="alert" className="rounded-lg border border-[#FDA4AF] bg-[#FFE4E6] px-4 py-3 text-sm text-[#9F1239]">
            {error}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#CFE3E0] pt-5">
          <button
            type="button"
            onClick={() => navigate(reportsPath)}
            className="rounded-lg border border-[#CFE3E0] px-4 py-2.5 text-sm font-semibold text-[#4B6478] hover:text-[#0E2436]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-civic inline-flex items-center gap-2 rounded-lg bg-[#08765d] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#075943] disabled:opacity-60"
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Submitting…' : isEditing ? 'Save and resubmit' : 'Submit report'}
          </button>
        </div>
        </fieldset>
      </form>
    </AreaShell>
  );
}
