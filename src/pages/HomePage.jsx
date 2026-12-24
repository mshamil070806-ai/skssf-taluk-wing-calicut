import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Trophy, Megaphone, FilePlus2, CalendarDays,
  ClipboardCheck, UsersRound, Award, MessagesSquare, NotebookText, ChevronRight,
} from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { Modal } from '../components/ui/Modal';
import { MediaLightbox } from '../components/ui/MediaLightbox';
import { TopCommittees } from '../components/ui/TopCommittees';
import { useLiveData } from '../lib/useLiveData';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../lib/format';

function Notices({ config, latest, ml }) {
  const [open, setOpen] = useState(false);
  const { data, error, refresh } = useLiveData(open ? '/api/public/announcements' : null);
  const announcements = data?.announcements || latest || [];
  const first = latest?.[0];
  const title = a => ml && a.titleMl || a.title;
  let deadline;
  if (config?.currentCycleMonth && config?.submissionDeadlineDay) {
    const [year, month] = config.currentCycleMonth.split('-').map(Number);
    const date = new Date(year, month - 1, Math.min(config.submissionDeadlineDay, new Date(year, month, 0).getDate()));
    const label = date.toLocaleDateString(ml ? 'ml-IN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    deadline = ml ? 'റിപ്പോർട്ട് സമർപ്പിക്കാനുള്ള അവസാന തീയതി ' + label : 'Report submission deadline is ' + label + '.';
  }
  const heading = ml ? 'അറിയിപ്പുകൾ' : 'Announcements';
  return (
    <div className="notice-strip" id="announcements">
      <button type="button" className="portal-wrap notice-inner" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="notice-caption"><Megaphone size={20} />{heading}</span>
        <span className="notice-text">{first ? title(first) : deadline || (ml ? 'പുതിയ അറിയിപ്പുകളില്ല' : 'No new announcements')}</span>
        <span className="notice-more"><span>{ml ? 'എല്ലാം കാണുക' : 'View all'}</span><ArrowRight size={17} /></span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={heading}>
        {deadline && <p className="flex gap-3 items-center bg-[#eef6f0] text-pine rounded-xl p-4 text-sm font-semibold">
          <CalendarDays size={18} className="shrink-0" />{deadline}
        </p>}
        {error && <p className="refresh-error">{ml ? 'അറിയിപ്പുകൾ ലഭിച്ചില്ല.' : 'Unable to load announcements.'}<button onClick={refresh}>Retry</button></p>}
        <div className="divide-y divide-[#dae6df]">
          {announcements.map(a => (
            <article key={a._id} className="py-5 wrap-anywhere">
              <p className="text-xs text-muted">{formatDate(a.createdAt)}
                {a.priority !== 'normal' && <b className="text-amber-800 capitalize ml-2">{a.priority}</b>}
              </p>
              <h3 className="mt-2 font-bold text-lg text-pine">{title(a)}</h3>
              <p className="mt-1 text-sm leading-6 whitespace-pre-line">{a.body}</p>
              {a.deadlineDate && <p className="mt-3 text-xs font-bold text-leaf">{ml ? 'അവസാന തീയതി' : 'Due'} {formatDate(a.deadlineDate)}</p>}
            </article>
          ))}
          {data && !announcements.length && <p className="pt-4 text-sm text-muted">{ml ? 'മറ്റ് അറിയിപ്പുകൾ ഇല്ല.' : 'There are no other announcements.'}</p>}
        </div>
      </Modal>
    </div>
  );
}

function PortalLinks({ user, ml }) {
  const admin = user?.role === 'admin';
  const links = [
    admin ? ['/admin/areas?new=1', UsersRound, ml ? 'കമ്മിറ്റി ചേർക്കുക' : 'Add committee']
      : user ? ['/area/reports', NotebookText, ml ? 'എന്റെ റിപ്പോർട്ടുകൾ' : 'My reports']
      : ['/register', UsersRound, ml ? 'കമ്മിറ്റി രജിസ്റ്റർ ചെയ്യുക' : 'Register a committee'],
    admin ? ['/admin/announcements', Megaphone, ml ? 'അറിയിപ്പ് നൽകുക' : 'Post announcement']
      : ['/areas', ClipboardCheck, ml ? 'കമ്മിറ്റികൾ' : 'Committee directory'],
    admin ? ['/admin/announcements?tab=inbox', MessagesSquare, ml ? 'സന്ദേശങ്ങൾ' : 'Committee messages']
      : ['/help', MessagesSquare, ml ? 'സഹായം തേടുക' : 'Contact the admin'],
  ];
  return (
    <section className="home-panel">
      <h2>{admin ? (ml ? 'അഡ്മിൻ' : 'Administration') : (ml ? 'കമ്മിറ്റി പോർട്ടൽ' : 'Committee portal')}</h2>
      <div>
        {links.map(([to, Icon, label]) => (
          <Link className="home-list-link" key={to} to={to}>
            <Icon size={20} />{label}<ChevronRight size={16} className="ml-auto" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  const [period, setPeriod] = useState('overall');
  const [work, setWork] = useState(null);
  const { data, error, refresh } = useLiveData('/api/public/overview');
  const admin = user?.role === 'admin';
  const ActionIcon = admin ? ClipboardCheck : FilePlus2;
  const award = data?.config?.excellenceAward;
  const activities = data?.bestActivity
    ? [data.bestActivity, ...data.topWorks.filter(w => w._id !== data.bestActivity._id)]
    : data?.topWorks || [];

  return (
    <>
      <Navbar />
      <main id="main-content" className="home-page">
        <section className="coast-hero">
          <img className="coast-mural" src="/images/calicut-coast.webp" alt="" fetchPriority="high" width="2172" height="724" />
          <div className="portal-wrap">
            <div className="hero-copy">
              <h1 translate="no">
                <span>SKSSF</span> Taluk Wing Calicut
              </h1>
              <p>{ml ? 'പ്രവർത്തന റിപ്പോർട്ടുകൾ സമർപ്പിക്കാം, മാർക്കുകളും കമ്മിറ്റി റാങ്കുകളും അറിയാം.' :
                'Submit activity reports, track your marks and follow the latest committee rankings.'}</p>
              <div className="hero-actions">
                <Link to="/leaderboard" className="portal-btn"><Trophy size={19} />{ml ? 'സ്കോർബോർഡ്' : 'View scoreboard'}</Link>
                <Link to={admin ? '/admin/evaluations' : '/area/submit'} className="portal-btn portal-btn-outline">
                  <ActionIcon size={19} />{admin ? (ml ? 'പരിശോധിക്കുക' : 'Review reports') : (ml ? 'റിപ്പോർട്ട് നൽകുക' : 'Submit report')}
                </Link>
              </div>
            </div>
          </div>
        </section>
        <Notices ml={ml} latest={data?.announcements} config={data?.config} />
        <div className="portal-wrap home-content">
          <TopCommittees rows={period === 'overall' ? data?.overallLeaderboard : data?.monthlyLeaderboard}
            period={period} onChange={setPeriod} error={error} refresh={refresh} />
          {award?.areaId?.slug && (
            <Link to={'/areas/' + award.areaId.slug} className="home-award">
              <Award size={34} />
              <div className="flex-1"><small>{award.title} · {award.period}</small>
                <h2>{award.areaId.name}</h2><p>{award.citation}</p>
              </div><ArrowUpRight />
            </Link>
          )}
          <div className="home-lower">
            <section className="home-panel">
              <div className="flex items-center justify-between gap-3">
                <h2>{ml ? 'കമ്മിറ്റി പ്രവർത്തനങ്ങൾ' : 'Committee activities'}</h2>
                <Link to="/works" className="text-link">{ml ? 'എല്ലാം' : 'View all'} <ArrowRight size={16} /></Link>
              </div>
              <div>
                {activities.slice(0,3).map(w => {
                  const photo = w.evidence?.find(e => e.mediaType === 'image');
                  return (
                    <button type="button" className="home-list-link" key={w._id} onClick={() => setWork(w)}>
                      {photo ? <img src={photo.url} alt="" loading="lazy" /> : <NotebookText size={22} />}
                      <span className="min-w-0">
                        <strong className="block truncate">{ml && w.titleMl || w.title}</strong>
                        <small>{w.areaId?.name} · {formatDate(w.eventDate)}</small>
                      </span>
                      {w.isBestActivityOfMonth && <Award size={19} />}
                      <ArrowUpRight size={17} className="ml-auto" />
                    </button>
                  );
                })}
                {data && !activities.length && <p className="py-5 text-muted text-sm">{ml ? 'അംഗീകരിച്ച റിപ്പോർട്ടുകൾ ഇവിടെ കാണാം.' : 'Approved reports will appear here.'}</p>}
              </div>
            </section>
            <PortalLinks user={user} ml={ml} />
          </div>
        </div>
        <MediaLightbox report={work} onClose={() => setWork(null)} />
      </main>
      <Footer />
    </>
  );
}
