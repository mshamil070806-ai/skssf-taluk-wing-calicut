import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, User, Phone, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { GlassCard } from '../components/motion/GlassCard';
import { BrandLogo } from '../components/ui/BrandLogo';
import { apiRequest, setStoredToken } from '../lib/api';

const COMMITTEE_TYPES = [
  'Area Committee',
  'Sector Committee',
  'Unit Committee',
  'Ward Committee',
  'Special Wing',
];

export function LoginPage({ defaultMode = 'login' }) {
  const { login, refreshUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState(defaultMode);

  useEffect(() => {
    setMode(defaultMode);
    setError('');
  }, [defaultMode]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [newCommitteeName, setNewCommitteeName] = useState('');
  const [newCommitteeCode, setNewCommitteeCode] = useState('');
  const [newCommitteeType, setNewCommitteeType] = useState('Area Committee');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast(`Welcome back, ${user.name}.`);
      navigate(user.role === 'admin' ? '/admin' : '/area');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          name,
          email,
          password,
          phone,
          role: 'area',
          createCommittee: true,
          newCommitteeName,
          newCommitteeCode,
          newCommitteeType,
        },
      });
      setStoredToken(res.token);
      await refreshUser();
      toast(`Committee "${res.user?.area?.name || newCommitteeName}" created!`);
      navigate('/area');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 liquid-ambient-light">
      {/* Left Branded Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between liquid-ambient-dark text-white p-12 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className="absolute -top-20 left-[-10%] h-[360px] w-[360px] rounded-full liquid-orb-teal" />
          <div className="absolute bottom-[-14%] right-[-8%] h-[380px] w-[380px] rounded-full liquid-orb-coral" />
        </div>

        <Link to="/" className="relative z-10 flex items-center gap-3 w-fit" translate="no">
          <BrandLogo size={48} />
          <div>
            <p className="text-base font-extrabold uppercase tracking-[0.04em] text-white">
              <span className="font-cooper text-xl">SKSSF</span> TALUK WING CALICUT
            </p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5EEAD4]">Committee Portal</p>
          </div>
        </Link>

        <GlassCard dark className="relative z-10 max-w-md rounded-3xl p-8">
          <p className="font-display text-3xl font-semibold leading-snug text-white">
            Create your committee account in one step.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-white/78">
            Register with your committee name and email to add projects and reports with photos &amp; videos. Admin approves and awards marks — live rankings update automatically on the Home page.
          </p>
        </GlassCard>
      </div>

      {/* Right Sign-in / Register Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-10">
        <GlassCard className="w-full max-w-lg mx-auto rounded-3xl p-7 sm:p-8">
          <div className="flex items-center justify-between mb-6 lg:hidden">
            <Link to="/" className="flex items-center gap-2.5" translate="no">
              <BrandLogo size={36} />
              <span className="text-xs sm:text-sm font-extrabold uppercase text-[#0E2436]">
                <span className="font-cooper text-base">SKSSF</span> TALUK WING CALICUT
              </span>
            </Link>
            <Link to="/" className="text-xs font-bold text-[#0F766E]">← Home</Link>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0E2436]/8 p-1 mb-6">
            <button type="button" onClick={() => { setMode('login'); setError(''); }} className={`rounded-lg py-2 text-xs font-bold ${mode === 'login' ? 'bg-[#0E2436] text-white shadow-sm' : 'text-[#4B6478]'}`}>
              Sign In
            </button>
            <button type="button" onClick={() => { setMode('register'); setError(''); }} className={`rounded-lg py-2 text-xs font-bold ${mode === 'register' ? 'bg-[#0E2436] text-white shadow-sm' : 'text-[#4B6478]'}`}>
              Create Committee
            </button>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0E2436]">
            {mode === 'login' ? 'Portal Sign In' : 'Create Committee Account'}
          </h1>
          <p className="mt-1 text-xs text-[#4B6478]">
            {mode === 'login'
              ? 'Sign in with your committee or Admin account.'
              : 'One simple form registers your committee directly so you can submit projects & reports right away.'}
          </p>

          {error && (
            <div role="alert" className="mt-4 rounded-xl border border-[#FDA4AF] bg-[#FFE4E6]/85 px-4 py-3 text-xs font-medium text-[#9F1239]">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-[#10283B] mb-1">Gmail / Email</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#4B6478] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input id="login-email" type="email" required autoComplete="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com…" className="liquid-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#0E2436]" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-password" className="text-xs font-bold text-[#10283B]">Password</label>
                  <Link to="/forgot-password" className="text-xs font-semibold text-[#D94635] hover:underline">Forgot password?</Link>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#4B6478] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input id="login-password" type={showPass ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password…" className="liquid-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm text-[#0E2436]" />
                  <button type="button" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B6478]">
                    {showPass ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="liquid-btn-coral btn-civic w-full rounded-xl py-3 text-sm font-bold disabled:opacity-60">
                {submitting ? 'Signing in…' : 'Sign In'}
              </button>

              {import.meta.env.DEV && (
                <div className="mt-4 rounded-2xl border border-white/75 bg-white/55 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F766E]">Local Dev Quick Fill</p>
                  <button
                    type="button"
                    onClick={() => { setEmail('admin@areaconnect.org'); setPassword('admin123'); setError(''); }}
                    className="mt-2 w-full rounded-xl border border-[#FF6B57]/35 bg-[#FF6B57]/10 px-3 py-2 text-left text-xs hover:border-[#FF6B57]"
                  >
                    <span className="font-bold text-[#D94635]">Fill Admin</span>
                    <span className="ml-2 text-[#4B6478]">admin@areaconnect.org / admin123</span>
                  </button>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
              <div className="rounded-2xl border border-[#0D9488]/30 bg-[#0D9488]/6 p-4 space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  Committee Details
                </p>
                <div>
                  <label htmlFor="reg-comm-name" className="block text-xs font-bold text-[#10283B] mb-1">Committee Name *</label>
                  <input id="reg-comm-name" required value={newCommitteeName} onChange={(e) => setNewCommitteeName(e.target.value)} placeholder="e.g., Kozhikode North Area" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="reg-comm-code" className="block text-[11px] font-bold text-[#10283B] mb-1">Short Code (optional)</label>
                    <input id="reg-comm-code" maxLength={6} placeholder="e.g., KZN" value={newCommitteeCode} onChange={(e) => setNewCommitteeCode(e.target.value.toUpperCase())} className="liquid-input w-full rounded-xl px-3 py-2 text-xs uppercase" />
                  </div>
                  <div>
                    <label htmlFor="reg-comm-type" className="block text-[11px] font-bold text-[#10283B] mb-1">Type</label>
                    <select id="reg-comm-type" value={newCommitteeType} onChange={(e) => setNewCommitteeType(e.target.value)} className="liquid-input w-full rounded-xl px-3 py-2 text-xs">
                      {COMMITTEE_TYPES.map((ct) => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-bold text-[#10283B] mb-1">Your Name *</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-[#4B6478] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input id="reg-name" required value={name} onChange={(e) => setName(e.target.value)} className="liquid-input w-full rounded-xl py-2 pl-9 pr-3 text-sm" />
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-bold text-[#10283B] mb-1">Phone</label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-[#4B6478] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input id="reg-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="liquid-input w-full rounded-xl py-2 pl-8 pr-3 text-sm" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-bold text-[#10283B] mb-1">Gmail / Email *</label>
                  <input id="reg-email" type="email" required spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-bold text-[#10283B] mb-1">Password *</label>
                  <input id="reg-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 chars…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="liquid-btn-coral btn-civic w-full rounded-xl py-3 text-sm font-bold disabled:opacity-60">
                {submitting ? 'Creating committee…' : 'Create Committee & Enter Portal'}
              </button>
            </form>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
