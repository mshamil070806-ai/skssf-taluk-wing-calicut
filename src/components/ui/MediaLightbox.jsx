import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  FileText,
  Users,
  MapPin,
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Share2,
} from 'lucide-react';
import { formatDate, formatNumber } from '../../lib/format';
import { appUrl, assetUrl } from '../../lib/api';

export function MediaLightbox({ report, onClose }) {
  const [idx, setIdx] = useState(0);
  const evidence = report?.evidence || [];
  const activeMedia = evidence[idx] || null;

  useEffect(() => {
    setIdx(0);
  }, [report?._id]);

  useEffect(() => {
    if (!report) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (evidence.length > 1 && e.key === 'ArrowRight') {
        setIdx((prev) => (prev + 1) % evidence.length);
      }
      if (evidence.length > 1 && e.key === 'ArrowLeft') {
        setIdx((prev) => (prev - 1 + evidence.length) % evidence.length);
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [report, onClose, evidence.length]);

  const handleShare = async () => {
    const shareUrl = report?.areaId?.slug
      ? `${window.location.origin}${appUrl(`/areas/${report.areaId.slug}`)}`
      : `${window.location.origin}${appUrl('/works')}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: report.title,
          text: `${report.title} — ${report.areaId?.name || 'SKSSF Twalaba Wing Calicut'}`,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // user cancelled share
    }
  };

  return (
    <AnimatePresence>
      {report && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={report.title}
          className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-6"
        >
          <motion.button
            type="button"
            aria-label="Close lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#091A28]/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 grid w-full max-w-5xl max-h-[92dvh] grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl liquid-glass-dark specular-edge text-white"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close gallery preview"
              className="absolute right-3 top-3 z-20 rounded-full bg-[#091A28]/75 border border-white/25 p-2 text-white hover:bg-[#0D9488] hover:text-[#0E2436] transition-colors backdrop-blur-md"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="lg:col-span-7 relative bg-[#091A28]/85 flex flex-col items-center justify-center min-h-[240px] max-h-[48dvh] lg:max-h-[92dvh]">
              <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                {activeMedia?.mediaType === 'video' ? (
                  <video
                    key={activeMedia.url}
                    src={assetUrl(activeMedia.url)}
                    controls
                    playsInline
                    className="w-full h-full max-h-[42dvh] lg:max-h-[82dvh] object-contain"
                  />
                ) : activeMedia?.mediaType === 'pdf' ? (
                  <div className="p-10 text-center">
                    <FileText className="h-14 w-14 text-[#5EEAD4] mx-auto mb-4" aria-hidden="true" />
                    <p className="font-medium text-white mb-4 break-all text-sm">{activeMedia.originalName}</p>
                    <a
                      href={assetUrl(activeMedia.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="liquid-btn-coral inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
                    >
                      Open PDF Document
                    </a>
                  </div>
                ) : (
                  <img
                    src={assetUrl(activeMedia?.url || report.areaId?.coverImageUrl || '/images/hero-civic.jpg')}
                    alt={activeMedia?.caption || report.title}
                    width={960}
                    height={640}
                    className="w-full h-full max-h-[42dvh] lg:max-h-[82dvh] object-contain bg-[#091A28]"
                  />
                )}
              </div>

              {evidence.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={() => setIdx((prev) => (prev - 1 + evidence.length) % evidence.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-[#091A28]/75 border border-white/25 p-2 text-white hover:bg-[#0D9488]"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={() => setIdx((prev) => (prev + 1) % evidence.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#091A28]/75 border border-white/25 p-2 text-white hover:bg-[#0D9488]"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <div className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#091A28]/70 border-t border-white/10 overflow-x-auto">
                    {evidence.map((ev, i) => (
                      <button
                        key={ev.filename}
                        type="button"
                        onClick={() => setIdx(i)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold border transition-colors ${
                          i === idx
                            ? 'bg-[#5EEAD4] text-[#0E2436] border-[#5EEAD4]'
                            : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {i + 1}. {ev.mediaType.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="lg:col-span-5 modal-scroll overflow-y-auto p-5 sm:p-8 flex flex-col justify-between max-h-[44dvh] lg:max-h-[92dvh]">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3 pr-8">
                  <span className="rounded-lg border border-[#5EEAD4]/40 bg-[#0D9488]/18 px-2.5 py-1 text-xs font-semibold text-[#FFABA0]">
                    {report.areaId?.name || 'Area Committee'}
                  </span>
                  <span className="text-xs font-mono text-white/60 tabular-nums" translate="no">
                    {report.uniqueId}
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-white leading-snug">
                  {report.title}
                </h3>
                {report.titleMl && (
                  <p className="font-ml mt-1 text-sm text-[#5EEAD4]/90">{report.titleMl}</p>
                )}

                <p className="mt-3 text-sm leading-relaxed text-white/80">
                  {report.description}
                </p>

                {report.impactSummary && (
                  <div className="mt-4 rounded-xl border border-white/15 bg-white/8 p-3.5 text-xs text-white/85 leading-relaxed">
                    <span className="font-semibold text-[#FFABA0]">Outcome: </span>
                    {report.impactSummary}
                  </div>
                )}

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/12 pt-4 text-xs">
                  <div>
                    <dt className="flex items-center gap-1.5 text-white/55">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Event Date
                    </dt>
                    <dd className="mt-1 font-semibold text-white">{formatDate(report.eventDate)}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-white/55">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" /> Participation
                    </dt>
                    <dd className="mt-1 font-semibold text-white tabular-nums">
                      {formatNumber(report.participationCount)} participants
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="flex items-center gap-1.5 text-white/55">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Venue &amp; Organizers
                    </dt>
                    <dd className="mt-1 font-semibold text-white">
                      {report.venue} — <span className="font-normal text-white/75">{report.organizers}</span>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/12 pt-4">
                <div className="flex items-center gap-2 text-[#FFABA0]">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(report.totalAwardedScore, 1)} marks
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Share
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
