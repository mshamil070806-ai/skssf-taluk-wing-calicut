import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from '../components/ui/BrandLogo';

export function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { token, password },
      });
      toast('Password updated. Sign in with your new password.');
      navigate('/login');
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
            <span className="font-cooper text-base">SKSSF</span> TWALABA WING CALICUT
          </span>
        </Link>

        <h1 className="font-display text-2xl font-semibold text-[#0E2436]">Set new password</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-[#FDA4AF] bg-[#FFE4E6] px-4 py-2.5 text-xs text-[#9F1239]">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="rp-pass" className="block text-xs font-bold text-[#10283B] mb-1.5">
              New Password (min 6 characters)
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-[#4B6478] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="rp-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CFE3E0] bg-[#ECF5F4] py-2.5 pl-10 pr-4 text-sm focus:bg-white"
              />
            </div>
          </div>
          <div>
            <label htmlFor="rp-confirm" className="block text-xs font-bold text-[#10283B] mb-1.5">
              Confirm Password
            </label>
            <input
              id="rp-confirm"
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-lg border border-[#CFE3E0] bg-[#ECF5F4] py-2.5 px-4 text-sm focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-civic w-full rounded-lg bg-[#0E2436] py-2.5 text-sm font-bold text-white hover:bg-[#134054] disabled:opacity-60"
          >
            {loading ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
