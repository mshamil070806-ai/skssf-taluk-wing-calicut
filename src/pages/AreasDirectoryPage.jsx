import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, MapPin, ArrowUpRight, Award, LogIn, Building2 } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { AreaCrest } from '../components/ui/AreaCrest';
import { GlassCard } from '../components/motion/GlassCard';
import { apiRequest, assetUrl } from '../lib/api';
import { formatNumber } from '../lib/format';
import { useLang } from '../context/LangContext';

export function AreasDirectoryPage() {
  const { lang } = useLang();
  const [areas, setAreas] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/public/areas')
      .then((res) => setAreas(res.areas || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = areas.filter((a) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name?.toLowerCase().includes(q) ||
      a.nameMl?.toLowerCase().includes(q) ||
      a.code?.toLowerCase().includes(q) ||
      a.committeeType?.toLowerCase().includes(q) ||
      a.coordinatorName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-dvh flex flex-col liquid-ambient-light">
      <Navbar />
      <main id="main-content" className="flex-1 pt-8 sm:pt-12 pb-20">
        <div className="portal-wrap">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#0E2436]/10 pb-8">
            <div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0E2436]">
                {lang === 'ml' ? 'എല്ലാ ഏരിയകളും കമ്മിറ്റികളും' : 'All Areas & Committees'}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#4B6478]">
                {areas.length > 0
                  ? `Showing all ${areas.length} active committees added so far.`
                  : 'No committees have been added yet. Create your first committee to get started.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {areas.length > 0 && (
                <div className="relative">
                  <Search className="h-4 w-4 text-[#4B6478] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Search areas or coordinators"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search committee…"
                    className="liquid-input rounded-xl py-2.5 pl-10 pr-4 text-xs sm:text-sm text-[#0E2436] w-60"
                  />
                </div>
              )}
              <Link
                to="/register?type=committee"
                className="liquid-btn-coral btn-civic inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Create Committee
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-sm text-[#4B6478]">Loading committees…</div>
          ) : areas.length === 0 ? (
            <GlassCard className="mt-12 max-w-xl mx-auto rounded-3xl p-10 text-center">
              <Building2 className="h-12 w-12 text-[#0D9488] mx-auto mb-3" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#0E2436]">No committees added yet</h2>
              <p className="mt-2 text-sm text-[#4B6478]">
                Sign in as District Admin to add Area Committees with logos and photos, or register a new committee account directly.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/register?type=committee" className="liquid-btn-coral rounded-xl px-5 py-2.5 text-xs font-bold">
                  Create Committee
                </Link>
                <Link to="/login" className="rounded-xl border border-[#CFE3E0] bg-white/80 px-5 py-2.5 text-xs font-bold text-[#0E2436]">
                  Admin Sign In
                </Link>
              </div>
            </GlassCard>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((area) => (
                <GlassCard
                  key={area._id}
                  className="rounded-3xl overflow-hidden flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1"
                >
                  <div>
                    <div className="h-40 bg-gradient-to-br from-[#0E2436] via-[#134054] to-[#0D9488] relative overflow-hidden">
                      {area.coverImageUrl ? (
                        <img src={assetUrl(area.coverImageUrl)} alt={area.name} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <AreaCrest code={area.code} logoUrl={area.logoUrl} rank={area.currentRank} size={58} />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-[#0E2436]/80 backdrop-blur-md border border-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#5EEAD4]">
                        {area.committeeType || 'Area Committee'}
                      </span>
                    </div>

                    <div className="p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <AreaCrest code={area.code} logoUrl={area.logoUrl} rank={area.currentRank} size={42} />
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#D94635]">
                              {area.currentRank ? `Rank #${area.currentRank}` : 'Unranked'} · {area.code}
                            </span>
                            <h2 className="font-display text-xl font-semibold text-[#0E2436] leading-tight truncate">
                              {area.name}
                            </h2>
                            {area.nameMl && <p className="font-ml text-xs text-[#4B6478] truncate">{area.nameMl}</p>}
                          </div>
                        </div>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            area.hasScore
                              ? 'font-display text-2xl text-[#0F766E]'
                              : area.currentRank !== null
                                ? 'rounded-full bg-[#0D9488]/14 px-2.5 py-1 text-[11px] font-sans text-[#0F766E]'
                                : 'text-[11px] font-sans text-[#4B6478] rounded-full bg-[#0E2436]/6 px-2 py-1'
                          }`}
                        >
                          {area.hasScore ? formatNumber(area.currentScore, 1) : area.currentRank !== null ? 'Ranked' : 'Not set'}
                        </span>
                      </div>

                      {area.tagline && <p className="mt-3 text-sm text-[#4B6478] leading-relaxed">{area.tagline}</p>}

                      <div className="mt-4 space-y-1.5 text-xs text-[#4B6478]">
                        <p>Coordinator: <strong className="text-[#0E2436]">{area.coordinatorName}</strong></p>
                        {area.headquarters && (
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
                            <span className="truncate">{area.headquarters}</span>
                          </p>
                        )}
                        <p className="flex items-center gap-1.5 tabular-nums">
                          <Users className="h-3.5 w-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
                          {area.members?.length || 0} members · {formatNumber(area.totalParticipants)} reach
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-[#0E2436]/10 bg-white/40 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#10283B] tabular-nums">
                      <Award className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                      {area.approvedReports} reports
                    </span>
                    <div className="flex items-center gap-3">
                      <Link to={`/areas/${area.slug}`} className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:text-[#0E2436]">
                        View Profile <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          {!loading && areas.length > 0 && !filtered.length && (
            <div className="mt-16 text-center text-sm text-[#4B6478]">
              No committees match “{query}”.
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
