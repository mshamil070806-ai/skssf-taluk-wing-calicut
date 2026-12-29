import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ChevronDown, Send } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { AdminShell } from './admin/AdminShell';
import { AreaShell } from './area/AreaShell';
import { accountInput, accountLabel } from '../components/ui/ProfileFields';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest } from '../lib/api';
import { useLiveData } from '../lib/useLiveData';

const faqs = [
  {
    en: ['Which account should I create?', 'Choose Personal to submit your own work. Enter your full name, phone number, email and password. Choose New committee only if you coordinate a new committee. To join an existing one, contact the admin.'],
    ml: ['ഏത് അക്കൗണ്ടാണ് തുടങ്ങേണ്ടത്?', 'സ്വന്തം പ്രവർത്തനങ്ങൾ സമർപ്പിക്കാൻ വ്യക്തിഗത അക്കൗണ്ട് തിരഞ്ഞെടുക്കുക. മുഴുവൻ പേര്, ഫോൺ നമ്പർ, ഇമെയിൽ, പാസ്‌വേഡ് എന്നിവ നൽകുക. പുതിയ കമ്മിറ്റിയുടെ ചുമതലക്കാർക്ക് പുതിയ കമ്മിറ്റി രജിസ്റ്റർ ചെയ്യാം. നിലവിലുള്ള കമ്മിറ്റിയിൽ ചേരാൻ അഡ്മിനെ ബന്ധപ്പെടുക.'],
  },
  {
    en: ['How do I send a report with photos?', 'Open Submit report on your dashboard. Give the activity a title, date and description. Attach up to eight photos, videos or PDFs and submit the report. The upload box shows the size limit for each file.'],
    ml: ['ഫോട്ടോകൾ ചേർത്ത് റിപ്പോർട്ട് അയക്കുന്നത് എങ്ങനെ?', 'ഡാഷ്ബോർഡിൽ “റിപ്പോർട്ട് നൽകുക” തിരഞ്ഞെടുക്കുക. പ്രവർത്തനത്തിന്റെ പേര്, തീയതി, വിവരണം എന്നിവ നൽകുക. ഫോട്ടോ, വീഡിയോ, PDF എന്നിവ ചേർത്ത് ആകെ എട്ട് ഫയലുകൾ വരെ അയക്കാം. ഓരോ ഫയലിന്റെയും പരമാവധി വലുപ്പം അപ്‌ലോഡ് ചെയ്യുന്നിടത്ത് കാണാം.'],
  },
  {
    en: ['Who can see my files?', 'Only you and the admin can open files in a personal report. When the admin approves a committee report, the report and its attachments become public. Include only material you have permission to share.'],
    ml: ['എന്റെ ഫയലുകൾ ആർക്കൊക്കെ കാണാം?', 'വ്യക്തിഗത റിപ്പോർട്ടിലെ ഫയലുകൾ നിങ്ങൾക്കും അഡ്മിനും മാത്രമേ കാണാനാകൂ. കമ്മിറ്റി റിപ്പോർട്ട് അംഗീകരിച്ചാൽ റിപ്പോർട്ടും അതിലെ ഫയലുകളും പൊതുജനങ്ങൾക്ക് കാണാം. പങ്കുവയ്ക്കാൻ അനുമതിയുള്ളവ മാത്രം ചേർക്കുക.'],
  },
  {
    en: ['Can I edit a report after sending it?', 'You can edit a pending report in My reports. The admin can approve it, reject it or request changes. If you receive a revision request, read the feedback, edit your report and submit it again.'],
    ml: ['അയച്ച റിപ്പോർട്ട് തിരുത്താമോ?', 'പരിശോധന കാത്തിരിക്കുന്ന റിപ്പോർട്ട് “എന്റെ റിപ്പോർട്ടുകൾ” എന്ന ഭാഗത്ത് തിരുത്താം. അഡ്മിന് റിപ്പോർട്ട് അംഗീകരിക്കാനോ നിരസിക്കാനോ തിരുത്തൽ ആവശ്യപ്പെടാനോ കഴിയും. തിരുത്തൽ ആവശ്യപ്പെട്ടാൽ നിർദേശങ്ങൾ വായിച്ച് മാറ്റങ്ങൾ വരുത്തി വീണ്ടും അയക്കുക.'],
  },
  {
    en: ['How do marks affect my rank?', 'Member rankings add up the marks the admin awards to your approved reports. The homepage shows the top three. On the scoreboard, switch between members and committees or choose a monthly view. Your name and marks are public.'],
    ml: ['മാർക്കിന്റെ അടിസ്ഥാനത്തിൽ റാങ്ക് നിശ്ചയിക്കുന്നത് എങ്ങനെ?', 'അംഗീകരിച്ച റിപ്പോർട്ടുകൾക്ക് അഡ്മിൻ നൽകിയ മാർക്കിന്റെ ആകെത്തുകയാണ് അംഗങ്ങളുടെ റാങ്കിന് അടിസ്ഥാനം. ആദ്യ മൂന്ന് സ്ഥാനങ്ങൾ ഹോം പേജിൽ കാണാം. സ്കോർബോർഡിൽ അംഗങ്ങളുടെയും കമ്മിറ്റികളുടെയും പട്ടിക വെവ്വേറെ കാണാം. മാസവും തിരഞ്ഞെടുക്കാം. പേരും മാർക്കും പൊതുവായി കാണിക്കും.'],
  },
  {
    en: ['Where do I find admin messages?', 'Sign in and open the bell to see report decisions, marks, announcements and replies. The newest unread message also appears on your dashboard. Open Notifications for older messages.'],
    ml: ['അഡ്മിന്റെ സന്ദേശങ്ങൾ എവിടെ കാണാം?', 'ലോഗിൻ ചെയ്ത് ബെൽ ചിഹ്നം അമർത്തിയാൽ റിപ്പോർട്ടിന്റെ നില, മാർക്ക്, അറിയിപ്പുകൾ, മറുപടികൾ എന്നിവ കാണാം. വായിക്കാത്തവയിൽ ഏറ്റവും പുതിയ സന്ദേശം ഡാഷ്ബോർഡിലും കാണും. പഴയ സന്ദേശങ്ങൾക്ക് അറിയിപ്പുകൾ തുറക്കുക.'],
  },
  {
    en: ['What if I forget my password?', 'Open Forgot password on the sign-in page and enter your registered email. The admin receives your request and can reset your password after checking your identity. Never include a password in a help request.'],
    ml: ['പാസ്‌വേഡ് മറന്നാൽ എന്തുചെയ്യണം?', 'ലോഗിൻ പേജിൽ “പാസ്‌വേഡ് മറന്നോ?” എന്ന ലിങ്ക് തുറന്ന് രജിസ്റ്റർ ചെയ്ത ഇമെയിൽ നൽകുക. അപേക്ഷ ലഭിച്ചാൽ അക്കൗണ്ട് നിങ്ങളുടേതാണെന്ന് ഉറപ്പാക്കിയ ശേഷം അഡ്മിന് പുതിയ പാസ്‌വേഡ് നൽകാം. സഹായം ചോദിക്കുമ്പോൾ പാസ്‌വേഡ് അയക്കരുത്.'],
  },
];

const heading = 'font-display text-2xl font-semibold text-pine';

function HelpTopics({ lang }) {
  const ml = lang === 'ml';
  const [expanded, setExpanded] = useState(0);
  return (
    <div className="min-w-0">
      <h2 className={heading}>{ml ? 'പതിവ് ചോദ്യങ്ങൾ' : 'Frequently asked questions'}</h2>
      <div className="mt-4 divide-y divide-[#d6e4dc] border-y border-[#d6e4dc]">
        {faqs.map((topic, index) => {
          const [question, answer] = topic[lang];
          const open = expanded === index;
          return (
            <div key={topic.en[0]}>
              <h3>
                <button type="button" aria-expanded={open} aria-controls={'answer-' + index}
                  onClick={() => setExpanded(open ? -1 : index)}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left font-bold text-pine hover:text-leaf">
                  {question}
                  <ChevronDown aria-hidden="true" size={19} className={'shrink-0 text-leaf transition-transform ' + (open ? 'rotate-180' : '')} />
                </button>
              </h3>
              <p id={'answer-' + index} hidden={!open} className="max-w-[68ch] pb-5 pr-4 text-[0.95rem] leading-7 text-muted">{answer}</p>
            </div>
          );
        })}
      </div>
      <section id="about" className="mt-9">
        <h2 className={heading}>{ml ? 'എസ്.കെ.എസ്.എസ്.എഫ് ത്വലബ വിംഗ് കോഴിക്കോട്' : 'About SKSSF Twalaba Wing Calicut'}</h2>
        <p className="mt-3 max-w-[68ch] text-[0.95rem] leading-7 text-muted">
          {ml ? 'അറബിക് കോളേജുകളിലും പള്ളി ദർസുകളിലും പഠിക്കുന്ന വിദ്യാർഥികളെ ത്വലബ വിംഗ് ഒരുമിപ്പിക്കുന്നു. കോഴിക്കോട് മേഖലയിലെ അംഗങ്ങൾക്കും കമ്മിറ്റികൾക്കും പ്രവർത്തനങ്ങൾ റിപ്പോർട്ട് ചെയ്യാനും മാർക്കും അറിയിപ്പുകളും അറിയാനും ഈ പോർട്ടൽ ഉപയോഗിക്കാം.'
            : 'Twalaba Wing brings together students from Arabic colleges and mosque dars programmes. Members and committees in Calicut use this portal to report activities, check marks and read notices.'}
        </p>
        <a href="https://skssf.in/twalaba/" target="_blank" rel="noopener noreferrer" className="text-link mt-3">
          {ml ? 'ത്വലബയെക്കുറിച്ച് എസ്.കെ.എസ്.എസ്.എഫ് വെബ്‌സൈറ്റിൽ വായിക്കുക' : 'Read about Twalaba on the SKSSF website'}
          <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
        </a>
      </section>
    </div>
  );
}

function GuestFields({ ml }) {
  const { data } = useLiveData('/api/public/areas', 0);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="help-name" className={accountLabel}>{ml ? 'പേര്' : 'Your name'}</label>
          <input id="help-name" name="name" required autoComplete="name" minLength={2} maxLength={120} className={accountInput} />
        </div>
        <div>
          <label htmlFor="help-phone" className={accountLabel}>{ml ? 'ഫോൺ (നിർബന്ധമില്ല)' : 'Phone (optional)'}</label>
          <input id="help-phone" name="phone" type="tel" autoComplete="tel" maxLength={30} className={accountInput} />
        </div>
      </div>
      <div>
        <label htmlFor="help-email" className={accountLabel}>{ml ? 'ഇമെയിൽ' : 'Email address'}</label>
        <input id="help-email" name="email" type="email" required autoComplete="email" className={accountInput} />
      </div>
      <div>
        <label htmlFor="help-area" className={accountLabel}>{ml ? 'കമ്മിറ്റി (നിർബന്ധമില്ല)' : 'Committee (optional)'}</label>
        <input id="help-area" name="areaName" list="help-areas" maxLength={120} className={accountInput} />
        <datalist id="help-areas">
          {data?.areas?.map(area => <option key={area._id} value={area.name}>{area.code}</option>)}
        </datalist>
      </div>
    </>
  );
}

function ContactForm({ user, ml, onSent }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    if (user) body.signedIn = true;
    setSending(true);
    setError('');
    try {
      await apiRequest('/api/public/help-requests', { method: 'POST', body });
      setSent(true);
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="contact" className="liquid-glass rounded-2xl p-5 sm:p-7">
      <h2 className={heading}>{ml ? 'അഡ്മിനെ ബന്ധപ്പെടുക' : 'Contact the admin'}</h2>
      {sent ? (
        <div className="mt-5 space-y-3">
          <p role="status" className="flex items-center gap-2 font-bold text-leaf">
            <CheckCircle2 aria-hidden="true" size={20} />{ml ? 'അഡ്മിന് സന്ദേശം അയച്ചു.' : 'Message sent to the admin.'}
          </p>
          <button type="button" className="text-link" onClick={() => setSent(false)}>{ml ? 'മറ്റൊരു സന്ദേശം അയക്കുക' : 'Send another message'}</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p className="mt-2 text-sm leading-relaxed text-muted wrap-anywhere">
            {user ? (ml ? <><strong>{user.name}</strong> എന്ന പേരിൽ അയക്കും. മറുപടി ഇവിടെ കാണാം.</>
              : <>Sending as <strong>{user.name}</strong>. Your reply will appear on this page.</>)
              : (ml ? 'അഡ്മിന് നിങ്ങളെ ബന്ധപ്പെടാൻ നിലവിൽ ഉപയോഗിക്കുന്ന ഇമെയിൽ നൽകുക.' : 'Use an email the admin can reach you at.')}
          </p>
          <fieldset disabled={sending} className="mt-5 min-w-0 space-y-4">
            {!user && <GuestFields ml={ml} />}
            <div>
              <label htmlFor="help-subject" className={accountLabel}>{ml ? 'വിഷയം' : 'Subject'}</label>
              <input id="help-subject" name="subject" required minLength={3} maxLength={180} className={accountInput} />
            </div>
            <div>
              <label htmlFor="help-msg" className={accountLabel}>{ml ? 'സന്ദേശം' : 'Message'}</label>
              <textarea id="help-msg" name="message" required minLength={8} maxLength={2000} rows={4}
                placeholder={ml ? 'എന്ത് സഹായമാണ് വേണ്ടത്?' : 'What do you need help with?'} className={accountInput} />
            </div>
            {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
            <button type="submit" className="portal-btn w-full min-h-12 disabled:opacity-60">
              <Send size={17} aria-hidden="true" />
              {sending ? (ml ? 'അയക്കുന്നു…' : 'Sending…') : (ml ? 'സന്ദേശം അയക്കുക' : 'Send message')}
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}

function HelpDesk({ user, ml, selected, requestsBasePath }) {
  const { data, error, refresh } = useLiveData(user ? '/api/public/my-help-requests' : null, 15000);
  const history = data?.requests || [];
  const requests = selected ? history.filter(item => item._id === selected) : history;
  const date = new Intl.DateTimeFormat(ml ? 'ml-IN' : 'en-IN', { dateStyle: 'medium' });

  return (
    <div className={'flex min-w-0 flex-col gap-7 ' + (selected ? 'max-lg:order-first' : '')}>
      <ContactForm user={user} ml={ml} onSent={refresh} />
      {user && (selected || history.length > 0 || error) && (
        <section id="requests" className={selected ? 'order-first' : ''}>
          <h2 className={heading}>{ml ? 'എന്റെ അപേക്ഷകൾ' : 'My help requests'}</h2>
          {error && <p className="refresh-error" role="alert">{error} <button onClick={refresh}>{ml ? 'വീണ്ടും ശ്രമിക്കുക' : 'Retry'}</button></p>}
          {selected && !error && !requests.length && <p role="status" className="mt-3 text-sm text-muted">
            {data ? (ml ? 'അപേക്ഷ കണ്ടെത്താനായില്ല.' : 'Request unavailable.') : (ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading your request…')}
          </p>}
          {requests.map(request => (
            <article key={request._id} className="mt-4 border-t border-[#d6e4dc] pt-4 text-sm leading-relaxed wrap-anywhere">
              <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                <time dateTime={request.createdAt}>{date.format(new Date(request.createdAt))}</time>
                {request.status === 'open' && <span>{ml ? 'മറുപടി കാത്തിരിക്കുന്നു' : 'Awaiting reply'}</span>}
              </div>
              <h3 className="mt-1 text-base font-bold text-pine">{request.subject}</h3>
              <p className="mt-1 whitespace-pre-line text-muted">{request.message}</p>
              {request.adminReply && <div className="mt-3 rounded-xl bg-[#e9f3ed] p-4 text-pine">
                <strong>{ml ? 'അഡ്മിന്റെ മറുപടി' : 'Admin reply'}</strong>
                <p className="mt-1 whitespace-pre-line">{request.adminReply}</p>
              </div>}
            </article>
          ))}
          {selected && <Link to={requestsBasePath || '/help#requests'} className="text-link mt-3">{ml ? 'എല്ലാ അപേക്ഷകളും കാണുക' : 'View all requests'}</Link>}
        </section>
      )}
    </div>
  );
}

export function HelpPage({ portal = null }) {
  const { lang } = useLang();
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const ml = lang === 'ml';
  const basePath = portal === 'admin' ? '/admin/help' : portal === 'area' ? '/area/help' : '/help';

  const body = (
    <>
      {!portal && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d6e4dc] pb-6">
          <h1 className="font-display text-4xl font-semibold text-pine sm:text-5xl">{ml ? 'സഹായ കേന്ദ്രം' : 'Help centre'}</h1>
          <nav aria-label={ml ? 'സഹായം' : 'Help'} className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {!user && !loading && <Link to="/register" className="text-link">{ml ? 'അക്കൗണ്ട് സൃഷ്ടിക്കുക' : 'Create account'}</Link>}
            {user?.role === 'admin' && <Link to="/admin/announcements?tab=inbox" className="text-link">{ml ? 'ഇൻബോക്സ്' : 'Help inbox'}</Link>}
            <Link to={`${basePath}#contact`} className="text-link">{ml ? 'ബന്ധപ്പെടുക' : 'Contact'}</Link>
            <Link to={`${basePath}#about`} className="text-link">{ml ? 'ത്വലബയെക്കുറിച്ച്' : 'About Twalaba'}</Link>
          </nav>
        </div>
      )}
      {portal && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4dc] pb-4">
          <nav aria-label={ml ? 'സഹായം' : 'Help'} className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {user?.role === 'admin' && <Link to="/admin/announcements?tab=inbox" className="text-link">{ml ? 'ഇൻബോക്സ്' : 'Help inbox'}</Link>}
            <Link to={`${basePath}#contact`} className="text-link">{ml ? 'ബന്ധപ്പെടുക' : 'Contact'}</Link>
            <Link to={`${basePath}#about`} className="text-link">{ml ? 'ത്വലബയെക്കുറിച്ച്' : 'About Twalaba'}</Link>
          </nav>
        </div>
      )}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
        <HelpTopics lang={lang} />
        {loading ? <p role="status" className="text-muted">{ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading…'}</p>
          : user?.needsProfile ? <section id="contact">
            <Link className="text-link" to="/area/profile">{ml ? 'സന്ദേശം അയക്കാൻ പ്രൊഫൈൽ പൂർത്തിയാക്കുക' : 'Complete your profile to send a message'}</Link>
          </section>
          : <HelpDesk key={user?.id || 'guest'} user={user} ml={ml} selected={params.get('request')} requestsBasePath={`${basePath}#requests`} />}
      </div>
    </>
  );

  if (portal === 'admin') {
    return (
      <AdminShell
        title={ml ? 'സഹായ കേന്ദ്രം' : 'Help centre'}
        subtitle={ml ? 'പതിവ് ചോദ്യങ്ങളും ത്വലബ വിംഗ് വിവരങ്ങളും.' : 'Frequently asked questions, committee guide & About Twalaba Wing'}
      >
        {body}
      </AdminShell>
    );
  }

  if (portal === 'area') {
    return (
      <AreaShell
        title={ml ? 'സഹായ കേന്ദ്രം' : 'Help centre'}
        subtitle={ml ? 'പതിവ് ചോദ്യങ്ങളും ത്വലബ വിംഗ് വിവരങ്ങളും അഡ്മിൻ സഹായവും.' : 'Guides, About SKSSF Twalaba Wing, and admin contact'}
      >
        {body}
      </AreaShell>
    );
  }

  return (
    <>
      <Navbar />
      <main id="main-content" className="portal-wrap pb-20 pt-8 sm:pt-12">
        {body}
      </main>
      <Footer />
    </>
  );
}
