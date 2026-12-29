import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Building2, CircleHelp, Eye, EyeOff, Languages, UserRound } from 'lucide-react';
import { portalDestination, useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import { Brand } from '../components/ui/BrandLogo';
import { accountInput, accountLabel, ProfileFields } from '../components/ui/ProfileFields';
import { PortalMotif } from '../components/ui/PortalMotif';

const COMMITTEE_TYPES = ['Area Committee', 'Sector Committee', 'Unit Committee', 'Ward Committee', 'Special Wing'];

function CommitteeFields({ ml }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="committee-name" className={accountLabel}>{ml ? 'കമ്മിറ്റിയുടെ പേര്' : 'Committee name'}</label>
        <input id="committee-name" name="newCommitteeName" required minLength={2} maxLength={120}
          autoComplete="organization" className={accountInput} />
      </div>
      <div>
        <label htmlFor="committee-type" className={accountLabel}>{ml ? 'കമ്മിറ്റിയുടെ തരം' : 'Committee type'}</label>
        <select id="committee-type" name="newCommitteeType" className={accountInput}>
          {COMMITTEE_TYPES.map(type => <option key={type}>{type}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="committee-code" className={accountLabel}>{ml ? 'കോഡ് (നിർബന്ധമില്ല)' : 'Short code (optional)'}</label>
        <input id="committee-code" name="newCommitteeCode" maxLength={10} className={accountInput + ' uppercase'} />
      </div>
    </div>
  );
}

function AccountForm({ signUp, ml }) {
  const { login, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const [committee, setCommittee] = useState(() => new URLSearchParams(search).get('type') === 'committee');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setError('');
    try {
      const user = signUp
        ? await register({ ...values, role: committee ? 'area' : 'member', createCommittee: committee })
        : await login(values.email, values.password);
      if (signUp) toast(ml ? 'അക്കൗണ്ട് സൃഷ്ടിച്ചു.' : 'Your account is ready.');
      const destination = portalDestination(user, state?.from);
      if (user.needsProfile) {
        navigate('/area/profile', { replace: true, state: { from: destination } });
      } else {
        navigate(destination, { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const action = signUp ? (ml ? 'അക്കൗണ്ട് സൃഷ്ടിക്കുക' : 'Create account') : (ml ? 'ലോഗിൻ ചെയ്യുക' : 'Sign in');
  const visibilityLabel = showPassword
    ? (ml ? 'പാസ്‌വേഡ് മറയ്ക്കുക' : 'Hide password')
    : (ml ? 'പാസ്‌വേഡ് കാണിക്കുക' : 'Show password');

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <h1 className="font-display text-3xl sm:text-4xl leading-tight text-pine font-bold">
        {signUp ? (ml ? 'പുതിയ അക്കൗണ്ട്' : 'Create your account') : (ml ? 'വീണ്ടും സ്വാഗതം' : 'Welcome back')}
      </h1>
      <p className="mt-2 text-muted text-[0.95rem] leading-relaxed">
        {signUp
          ? (ml ? 'നിങ്ങളുടെ പേരിലോ പുതിയ കമ്മിറ്റിയുടെ പേരിലോ രജിസ്റ്റർ ചെയ്യാം.' : 'Register for yourself or set up a new committee.')
          : (ml ? 'അംഗങ്ങൾക്കും അഡ്മിനും ഇമെയിൽ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യാം.' : 'Members and administrators can sign in with their email.')}
      </p>
      <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
        {signUp && (
          <>
            <div className="grid grid-cols-2 rounded-xl bg-[#eaf2ee] p-1" role="group" aria-label={ml ? 'അക്കൗണ്ട് തരം' : 'Account type'}>
              {[
                [false, UserRound, ml ? 'വ്യക്തിഗതം' : 'Personal'],
                [true, Building2, ml ? 'പുതിയ കമ്മിറ്റി' : 'New committee'],
              ].map(([value, Icon, label]) => (
                <button key={label} type="button" aria-pressed={committee === value}
                  onClick={() => { setCommittee(value); setError(''); }}
                  className={'flex items-center justify-center gap-2 font-bold text-sm rounded-lg py-2.5 ' +
                    (committee === value ? 'bg-white text-pine shadow-sm' : 'text-muted hover:text-pine')}>
                  <Icon size={17} className="max-[360px]:hidden" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            {committee && <CommitteeFields ml={ml} />}
            <ProfileFields />
          </>
        )}
        <div>
          <label htmlFor="account-email" className={accountLabel}>{ml ? 'ഇമെയിൽ' : 'Email address'}</label>
          <input id="account-email" name="email" type="email" required autoComplete={signUp ? 'email' : 'username'}
            spellCheck={false} className={accountInput} />
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="account-password" className={accountLabel}>{ml ? 'പാസ്‌വേഡ്' : 'Password'}</label>
            {!signUp && <Link to="/forgot-password" className="text-link">{ml ? 'പാസ്‌വേഡ് മറന്നോ?' : 'Forgot password?'}</Link>}
          </div>
          <div className="relative">
            <input id="account-password" name="password" required type={showPassword ? 'text' : 'password'}
              minLength={signUp ? 6 : undefined} autoComplete={signUp ? 'new-password' : 'current-password'}
              placeholder={signUp ? (ml ? 'കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ' : 'At least 6 characters') : ''}
              className={accountInput + ' pr-12'} />
            <button type="button" className="absolute inset-y-0 right-0 px-3.5 text-muted hover:text-leaf"
              aria-label={visibilityLabel} onClick={() => setShowPassword(v => !v)}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {signUp && <p className="text-xs leading-relaxed text-muted">
          {ml ? 'റാങ്ക് പട്ടികയിൽ നിങ്ങളുടെ പേരും മാർക്കും കാണിക്കും. ഫോൺ നമ്പർ പരസ്യമാക്കില്ല.'
            : 'Your name and marks appear in the rankings. Your phone number stays private.'}
        </p>}
        {error && <p role="alert" className="refresh-error">{error}</p>}
        <button type="submit" className="portal-btn w-full min-h-12 disabled:opacity-60" disabled={submitting}>
          {submitting ? (ml ? 'കാത്തിരിക്കുക…' : 'Please wait…') : action}
        </button>
      </form>
      <p className="mt-6 text-sm text-muted text-center">
        {signUp ? (ml ? 'അക്കൗണ്ട് ഉണ്ടോ?' : 'Already have an account?') : (ml ? 'പുതിയ അംഗമാണോ?' : 'New to the portal?')}{' '}
        <Link to={signUp ? '/login' : '/register'} className="text-link" state={state}>
          {signUp ? (ml ? 'ലോഗിൻ ചെയ്യുക' : 'Sign in') : (ml ? 'അക്കൗണ്ട് സൃഷ്ടിക്കുക' : 'Create account')}
        </Link>
      </p>
    </div>
  );
}

export function LoginPage({ defaultMode = 'login' }) {
  const { lang, toggleLang } = useLang();
  const ml = lang === 'ml';
  return (
    <div className="min-h-dvh flex flex-col bg-white">
      <header className="flex justify-between items-center px-3 min-[375px]:px-4 sm:px-8 lg:px-12 py-4 border-b border-[#dde6e2]">
        <Link to="/" aria-label={ml ? 'ഹോം' : 'Home'}><Brand size={42} /></Link>
        <div className="flex items-center gap-3 min-[375px]:gap-4 sm:gap-6">
          <button type="button" onClick={toggleLang} className="language-button">
            <Languages size={16} className="max-[375px]:hidden" aria-hidden="true" />{ml ? 'English' : 'മലയാളം'}
          </button>
          <Link to="/help" className="text-link" aria-label={ml ? 'സഹായം' : 'Help'}>
            <CircleHelp size={18} aria-hidden="true" /><span className="hidden sm:inline">{ml ? 'സഹായം' : 'Help'}</span>
          </Link>
        </div>
      </header>
      <main id="main-content" className="flex-1 flex flex-col lg:grid lg:grid-cols-[44%_1fr]">
        <div className="relative hidden lg:block overflow-hidden bg-pine">
          <PortalMotif className="absolute inset-0 w-full h-full" />
        </div>
        <section className="px-5 py-10 sm:px-12 lg:px-[5vw] flex items-center sm:flex-1">
          <AccountForm key={defaultMode} signUp={defaultMode === 'register'} ml={ml} />
        </section>
      </main>
    </div>
  );
}
