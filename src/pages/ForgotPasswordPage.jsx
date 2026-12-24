import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { BrandLogo } from '../components/ui/BrandLogo';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center liquid-ambient-light p-6">
      <div className="w-full max-w-md rounded-3xl liquid-glass-strong specular-edge p-8">
        <Link to="/" className="inline-flex items-center gap-2.5 text-[#0E2436] mb-6" translate="no">
          <BrandLogo size={38} />
          <span className="text-sm font-extrabold uppercase">
            <span className="font-cooper text-base">SKSSF</span> TALUK WING CALICUT
          </span>
        </Link>

        <h1 className="font-display text-2xl font-semibold text-[#0E2436]">Reset your password</h1>
        <p className="mt-1.5 text-sm text-[#4B6478]">
          Enter your registered email to generate a 30-minute secure reset link.
        </p>

        {result ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border border-[#5EEAD4] bg-[#CCFBF1]/50 p-4 text-sm text-[#0F5E59]">
              {result.message}
            </div>
            {result.devResetPath && (
              <div className="rounded-lg border border-[#0D9488]/40 bg-[#F0FDFA] p-4 text-xs text-[#10283B]">
                <p className="font-bold text-[#0F766E] mb-1">Local Development Reset Link:</p>
                <Link to={result.devResetPath} className="font-semibold underline break-all text-[#0E2436]">
                  {result.devResetPath}
                </Link>
              </div>
            )}
            <Link to="/login" className="block text-center text-sm font-semibold text-[#0E2436] underline">
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-[#FDA4AF] bg-[#FFE4E6] px-4 py-2.5 text-xs text-[#9F1239]">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="fp-email" className="block text-xs font-bold text-[#10283B] mb-1.5">
                Registered Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#4B6478] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="fp-email"
                  name="email"
                  type="email"
                  required
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@areaconnect.org…"
                  className="w-full rounded-lg border border-[#CFE3E0] bg-[#ECF5F4] py-2.5 pl-10 pr-4 text-sm focus:bg-white focus:border-[#0D9488]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-civic w-full rounded-lg bg-[#0E2436] py-2.5 text-sm font-bold text-white hover:bg-[#134054] disabled:opacity-60"
            >
              {loading ? 'Generating link…' : 'Send Reset Link'}
            </button>
            <Link to="/login" className="block text-center text-xs font-semibold text-[#4B6478] hover:text-[#0E2436]">
              Return to Sign In
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
