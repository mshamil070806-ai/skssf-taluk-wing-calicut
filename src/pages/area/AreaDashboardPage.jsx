import { Link } from 'react-router-dom';
import { ArrowRight, Bell, ChevronRight, FilePlus2, FileText, Megaphone, Trophy, UserRound } from 'lucide-react';
import { AreaShell } from './AreaShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { UnreadNotice } from '../../components/ui/UnreadNotice';
import { Podium } from '../../components/ui/TopRankings';
import { useLiveData } from '../../lib/useLiveData';
import { assetUrl } from '../../lib/api';
import { formatDate, formatMarks } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';

function DashboardPanel({ icon: Icon, title, to, action, children }) {
  return (
    <section className="home-panel member-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5ece8] pb-3">
        <h2 className="flex items-center gap-2">
          <Icon size={20} className="shrink-0" aria-hidden="true" />{title}
        </h2>
        {to && <Link className="text-link" to={to}>{action} <ArrowRight size={15} aria-hidden="true" /></Link>}
      </div>
      {children}
    </section>
  );
}

export function AreaDashboardPage() {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  const { data, error, refresh } = useLiveData('/api/area/dashboard', 15000);
  const stats = data?.summary;
  const counts = stats?.counts;

  return (
    <AreaShell title={ml ? 'എന്റെ ഡാഷ്ബോർഡ്' : 'My dashboard'} subtitle={user.area?.name}
      headerActions={<Link to="/area/submit" className="portal-btn member-submit">
        <FilePlus2 size={17} aria-hidden="true" />
        <span className="max-[481px]:sr-only">{ml ? 'റിപ്പോർട്ട് നൽകുക' : 'Submit report'}</span>
      </Link>}>
      <div className="member-dashboard">
        <UnreadNotice />
        {error && <div role="alert" className="refresh-error">{error}
          <button onClick={refresh}>{ml ? 'വീണ്ടും ശ്രമിക്കുക' : 'Retry'}</button>
        </div>}
        {!data && !error && <p role="status">{ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading your dashboard…'}</p>}
        {data && <>
          <section className="member-summary">
            <div className="member-identity">
              <h2 className="text-2xl font-display font-bold wrap-anywhere">{user.name}</h2>
              <Link className="inline-flex items-center gap-1.5 text-sm hover:underline" to="/area/profile">
                <UserRound size={15} className="shrink-0" aria-hidden="true" />{ml ? 'പ്രൊഫൈൽ തിരുത്തുക' : 'Edit profile'}
              </Link>
            </div>
            <dl>
              {[
                [ml ? 'എന്റെ റാങ്ക്' : 'My rank', stats.currentRank ? '#' + stats.currentRank : '—'],
                [ml ? 'ആകെ മാർക്ക്' : 'My marks', formatMarks(stats.overallScore)],
                [ml ? 'അംഗീകരിച്ചത്' : 'Approved', counts.approved],
                [ml ? 'പരിശോധനയിൽ' : 'Pending', counts.submitted],
              ].map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </section>
          {counts.revision_requested > 0 && (
            <Link to="/area/reports?status=revision_requested" className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-950">
              <strong>{counts.revision_requested} {ml ? 'റിപ്പോർട്ടിൽ തിരുത്തൽ വേണം' : counts.revision_requested === 1 ? 'report needs changes' : 'reports need changes'}</strong>
              <span className="font-semibold underline">{ml ? 'കാണുക' : 'Review changes'}</span>
            </Link>
          )}
          <div className="member-activity">
            <DashboardPanel icon={FileText} title={ml ? 'സമീപകാല റിപ്പോർട്ടുകൾ' : 'Recent reports'}
              to="/area/reports" action={ml ? 'എല്ലാം' : 'View all'}>
              {data.recentReports.map(report => {
                const photo = report.evidence.find(e => e.mediaType === 'image');
                return (
                  <Link to={'/area/reports?report=' + report._id} className="home-list-link member-report" key={report._id}>
                    {photo ? <img src={assetUrl(photo.url)} alt="" /> : <FileText size={20} />}
                    <div className="min-w-0">
                      <span className="block truncate">{ml && report.titleMl || report.title}</span>
                      <small>{formatDate(report.eventDate)}</small>
                    </div>
                    <StatusBadge status={report.status} />
                    <ChevronRight size={16} />
                  </Link>
                );
              })}
              {!data.recentReports.length && <div className="member-empty">
                <FilePlus2 size={26} className="text-leaf" aria-hidden="true" />
                <p className="text-pine font-bold">{ml ? 'ആദ്യ റിപ്പോർട്ട് സമർപ്പിക്കാം' : 'Send your first project for review'}</p>
                <p className="text-muted text-sm">{ml ? 'ഫോട്ടോ, വീഡിയോ, PDF എന്നിവ ചേർക്കാം.' : 'Describe your work and attach photos, videos or a PDF.'}</p>
                <Link to="/area/submit" className="text-link">{ml ? 'റിപ്പോർട്ട് തയ്യാറാക്കുക' : 'Start a report'} <ArrowRight size={15} /></Link>
              </div>}
            </DashboardPanel>
            <DashboardPanel icon={Megaphone} title={ml ? 'പൊതു അറിയിപ്പുകൾ' : 'Announcements'}>
              {data.announcements.map(a => (
                <details key={a._id} className="py-3 border-b border-[#dde6e2] text-sm wrap-anywhere">
                  <summary className="font-semibold">{ml && a.titleMl || a.title}</summary>
                  <p className="mt-2 text-muted whitespace-pre-line">{a.body}</p>
                </details>
              ))}
              <div className={data.announcements.length ? 'mt-4' : 'member-empty'}>
                {!data.announcements.length && <>
                  <Bell size={26} className="text-leaf" aria-hidden="true" />
                  <p className="text-muted text-sm">{ml ? 'പുതിയ അറിയിപ്പുകളില്ല.' : 'No new announcements.'}</p>
                </>}
                <Link className="text-link" to="/area/notifications">{ml ? 'എന്റെ അറിയിപ്പുകൾ' : 'My notifications'} <ArrowRight size={15} /></Link>
              </div>
              {data.area && <Link to={'/areas/' + data.area.slug} className="home-list-link mt-4">
                {data.area.name} <ChevronRight className="ml-auto" size={15} />
              </Link>}
            </DashboardPanel>
          </div>
          <DashboardPanel icon={Trophy} title={ml ? 'ആദ്യ മൂന്ന് സ്ഥാനങ്ങൾ' : 'Top 3 members'}
            to="/leaderboard" action={ml ? 'റാങ്ക് പട്ടിക' : 'Scoreboard'}>
            <Podium rows={data.topMembers} />
          </DashboardPanel>
        </>}
      </div>
    </AreaShell>
  );
}
