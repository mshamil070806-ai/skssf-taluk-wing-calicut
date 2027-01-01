import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ThumbsUp, Users, MapPin, Award, FileText, Search, Share2 } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { AreaCrest } from '../components/ui/AreaCrest';
import { MediaLightbox } from '../components/ui/MediaLightbox';
import { GlassCard } from '../components/motion/GlassCard';
import { apiRequest, appUrl, assetUrl } from '../lib/api';
import { formatDate, formatNumber } from '../lib/format';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';

export function WorksVotingPage() {
  const { lang } = useLang();
  const { toast } = useToast();
  const [data, setData] = useState({ works: [], areas: [], criteria: [] });
  const [areaId, setAreaId] = useState('');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('votes');
  const [lightbox, setLightbox] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    const qs = new URLSearchParams({ sort });
    if (areaId) qs.set('areaId', areaId);
    if (category) qs.set('category', category);
    apiRequest(`/api/public/works?${qs.toString()}`)
      .then(setData)
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaId, category, sort]);

  const visibleWorks = (data.works || []).filter((w) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      w.title?.toLowerCase().includes(q) ||
      w.titleMl?.toLowerCase().includes(q) ||
      w.description?.toLowerCase().includes(q) ||
      w.areaId?.name?.toLowerCase().includes(q)
    );
  });

  const handleShareWork = async (w) => {
    const url = w.areaId?.slug
      ? `${window.location.origin}${appUrl(`/areas/${w.areaId.slug}`)}`
      : `${window.location.origin}${appUrl('/works')}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: w.title, text: w.areaId?.name || '', url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast('Link copied to clipboard.');
      }
    } catch {
      // cancelled
    }
  };

  const handleVote = async (workId) => {
    try {
      const res = await apiRequest(`/api/public/works/${workId}/vote`, { method: 'POST' });
      setData((prev) => ({
        ...prev,
        works: prev.works.map((w) =>
          w._id === workId ? { ...w, votesCount: res.votesCount, hasVoted: res.hasVoted } : w
        ),
      }));
      toast(res.hasVoted ? 'Vote recorded!' : 'Vote removed.');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-dvh flex flex-col liquid-ambient-light">
      <Navbar />
      <main id="main-content" className="flex-1 pt-8 sm:pt-12 pb-20">
        <div className="portal-wrap">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#0E2436]/10 pb-8">
            <div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0E2436]">
                {lang === 'ml' ? 'കമ്മിറ്റി വർക്കുകളും വോട്ടിംഗും' : 'Committee Works & Voting'}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#4B6478]">
                {lang === 'ml'
                  ? 'പ്രസിദ്ധീകരിച്ച എല്ലാ പ്രവർത്തനങ്ങളും കാണാനും ഇഷ്ടപ്പെട്ട വർക്കുകൾക്ക് വോട്ട് ചെയ്യാനും ഇവിടെ സാധിക്കും.'
                  : 'Review every approved work submitted by committees and cast your vote to recognize impactful initiatives.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <div className="relative flex-1 sm:flex-none min-w-[170px]">
                <Search className="h-3.5 w-3.5 text-[#4B6478] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search works"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search works…"
                  className="liquid-input w-full sm:w-48 rounded-xl py-2 pl-8 pr-3 text-xs font-medium text-[#0E2436]"
                />
              </div>
              <select
                aria-label="Filter by Committee"
                value={areaId}
                onChange={(e) => setAreaId(e.target.value)}
                className="liquid-input rounded-xl px-3 py-2 text-xs font-semibold text-[#0E2436]"
              >
                <option value="">All Committees</option>
                {data.areas.map((a) => (
                  <option key={a._id} value={a._id}>{a.name}</option>
                ))}
              </select>
              {data.criteria?.length > 0 && (
                <select
                  aria-label="Filter by Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="liquid-input rounded-xl px-3 py-2 text-xs font-semibold text-[#0E2436]"
                >
                  <option value="">All Categories</option>
                  {data.criteria.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              )}
              <select
                aria-label="Sort works"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="liquid-input rounded-xl px-3 py-2 text-xs font-semibold text-[#0E2436]"
              >
                <option value="votes">Most Voted</option>
                <option value="recent">Most Recent</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-sm text-[#4B6478]">Loading works…</div>
          ) : visibleWorks.length === 0 ? (
            <GlassCard className="mt-12 max-w-xl mx-auto rounded-3xl p-10 text-center">
              <Award className="h-10 w-10 text-[#0D9488] mx-auto mb-3" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#0E2436]">
                {data.works.length === 0 ? 'No works published yet' : 'No works match your search'}
              </h2>
              <p className="mt-2 text-sm text-[#4B6478]">
                {data.works.length === 0
                  ? 'Once committees submit activity reports and District Admin approves them, every work appears here for public voting.'
                  : 'Try clearing the search or choosing another committee/category filter.'}
              </p>
              {data.works.length === 0 && (
                <Link to="/login" className="mt-5 inline-block liquid-btn-coral rounded-xl px-5 py-2.5 text-xs font-bold">
                  Sign In to Submit Work
                </Link>
              )}
            </GlassCard>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleWorks.map((w) => (
                <GlassCard key={w._id} className="rounded-3xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => setLightbox(w)}
                      aria-label={`Preview ${w.title}`}
                      className="block w-full h-48 bg-gradient-to-br from-[#0E2436] via-[#134054] to-[#0D9488] relative overflow-hidden text-left"
                    >
                      {w.evidence?.find((e) => e.mediaType === 'image')?.url ? (
                        <img
                          src={assetUrl(w.evidence.find((e) => e.mediaType === 'image').url)}
                          alt={w.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : w.evidence?.find((e) => e.mediaType === 'video')?.url ? (
                        <video
                          src={assetUrl(w.evidence.find((e) => e.mediaType === 'video').url)}
                          preload="metadata"
                          muted
                          className="h-full w-full object-cover bg-[#0E2436]"
                        />
                      ) : w.areaId?.coverImageUrl ? (
                        <img
                          src={assetUrl(w.areaId.coverImageUrl)}
                          alt={w.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <AreaCrest code={w.areaId?.code || 'AC'} logoUrl={w.areaId?.logoUrl} size={60} />
                        </div>
                      )}
                      {w.isBestActivityOfMonth && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FF6B57] px-2.5 py-1 text-[10px] font-bold text-white shadow-md">
                          <Award className="h-3 w-3" aria-hidden="true" /> Best Work
                        </span>
                      )}
                      {w.evidence?.length > 1 && (
                        <span className="absolute right-3 bottom-3 rounded-full bg-[#0E2436]/80 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-white">
                          {w.evidence.length} files
                        </span>
                      )}
                    </button>

                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {w.areaId?.slug ? (
                          <Link to={`/areas/${w.areaId.slug}`} className="font-bold text-[#0F766E] hover:underline truncate">
                            {w.areaId.name}
                          </Link>
                        ) : (
                          <span className="font-bold text-[#0F766E] truncate">{w.areaId?.name || 'Committee'}</span>
                        )}
                        <span className="text-[#4B6478] tabular-nums shrink-0">{formatDate(w.eventDate)}</span>
                      </div>
                      <button type="button" onClick={() => setLightbox(w)} className="text-left">
                        <h2 className="mt-2 font-display text-lg font-semibold text-[#0E2436] leading-snug hover:text-[#0F766E] transition-colors">
                          {w.title}
                        </h2>
                      </button>
                      <p className="mt-2 text-xs text-[#4B6478] leading-relaxed line-clamp-3">{w.description}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#4B6478] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" /> {formatNumber(w.participationCount)}
                        </span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {w.venue}
                        </span>
                      </div>
                      {w.evidence?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setLightbox(w)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#CFE3E0] bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-[#0E2436] hover:border-[#0D9488]"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" /> View Media ({w.evidence.length})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#0E2436]/10 bg-white/45 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0E2436] tabular-nums">
                      {w.totalAwardedScore > 0 ? `${formatNumber(w.totalAwardedScore, 1)} pts` : 'Verified work'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleShareWork(w)}
                        aria-label={`Share ${w.title}`}
                        className="rounded-xl border border-[#CFE3E0] bg-white/85 p-2 text-[#4B6478] hover:border-[#0D9488] hover:text-[#0E2436]"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVote(w._id)}
                        className={`btn-civic inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors ${
                          w.hasVoted
                            ? 'bg-[#FF6B57] text-white border-[#FF6B57] shadow-sm'
                            : 'bg-white/85 text-[#0E2436] border-[#CFE3E0] hover:border-[#FF6B57] hover:text-[#D94635]'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        {w.hasVoted ? 'Voted' : 'Vote'}
                        <span className="ml-0.5 tabular-nums">({w.votesCount || 0})</span>
                      </button>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      </main>
      <MediaLightbox report={lightbox} onClose={() => setLightbox(null)} />
      <Footer />
    </div>
  );
}
