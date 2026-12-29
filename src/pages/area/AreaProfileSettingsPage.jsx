import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LockKeyhole, Save } from 'lucide-react';
import { AreaShell } from './AreaShell';
import { portalDestination, useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { accountInput, accountLabel, ProfileFields } from '../../components/ui/ProfileFields';

function initials(name) {
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter();
  return name.trim().split(/\s+/).slice(0, 2).map(word =>
    segmenter ? segmenter.segment(word).containing(0)?.segment : word[0]
  ).join('').toUpperCase();
}

export function AreaProfileSettingsPage() {
  const { user, updateProfile } = useAuth();
  const ml = useLang().lang === 'ml';
  const { toast } = useToast();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const title = user.needsProfile
    ? (ml ? 'പ്രൊഫൈൽ പൂർത്തിയാക്കുക' : 'Complete your profile')
    : (ml ? 'എന്റെ പ്രൊഫൈൽ' : 'My profile');

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateProfile(Object.fromEntries(new FormData(event.currentTarget)));
      toast(ml ? 'പ്രൊഫൈൽ സേവ് ചെയ്തു.' : 'Profile saved.');
      if (user.needsProfile) navigate(portalDestination(updated, state?.from), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AreaShell title={title}>
      <section className="max-w-2xl bg-white rounded-2xl border border-[#dde6e2] px-5 py-6 sm:p-8">
        <header className="flex items-center gap-4 pb-5 mb-5 border-b border-[#dde6e2]">
          <span aria-hidden="true" className="rounded-full size-14 shrink-0 grid place-items-center bg-pine text-white text-lg font-bold">
            {initials(user.name)}
          </span>
          <div className="min-w-0 wrap-anywhere">
            <h2 className="font-bold text-pine text-xl">{user.name}</h2>
            <p className="text-muted text-sm">{user.area?.name || (ml ? 'വ്യക്തിഗത അക്കൗണ്ട്' : 'Personal account')}</p>
          </div>
        </header>
        {user.needsProfile && (
          <p className="rounded-xl bg-[#eef6f0] text-pine px-4 py-3 text-sm mb-5" role="status">
            {ml ? 'തുടരാൻ നിങ്ങളുടെ മുഴുവൻ പേരും ഫോൺ നമ്പറും നൽകുക.'
              : 'Enter your full name and phone number to continue.'}
          </p>
        )}
        <form onSubmit={save} className="grid gap-5">
          <ProfileFields user={user} />
          <div>
            <label htmlFor="profile-email" className={accountLabel}>{ml ? 'ഇമെയിൽ' : 'Email address'}</label>
            <div className="relative">
              <input id="profile-email" type="email" value={user.email} readOnly className={accountInput + ' pr-11 read-only:bg-[#f5f8f6]'} />
              <LockKeyhole size={16} aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 right-4 text-muted" />
            </div>
          </div>
          <div>
            <label htmlFor="profile-designation" className={accountLabel}>
              {ml ? 'പദവി (നിർബന്ധമില്ല)' : 'Designation (optional)'}
            </label>
            <input id="profile-designation" name="designation" maxLength={120} defaultValue={user.designation}
              autoComplete="organization-title" className={accountInput} />
          </div>
          <p className="text-sm text-muted leading-relaxed">
            {ml ? 'റാങ്ക് പട്ടികയിൽ നിങ്ങളുടെ പേരും മാർക്കും കാണിക്കും. ഫോൺ നമ്പർ പരസ്യമാക്കില്ല.'
              : 'Your name and marks appear in the rankings. Your phone number stays private.'}
          </p>
          {error && <p className="refresh-error" role="alert">{error}</p>}
          <button type="submit" disabled={saving} className="portal-btn sm:justify-self-start disabled:opacity-60">
            <Save size={17} aria-hidden="true" />
            {saving ? (ml ? 'സേവ് ചെയ്യുന്നു…' : 'Saving…')
              : user.needsProfile ? (ml ? 'സേവ് ചെയ്ത് തുടരുക' : 'Save and continue')
              : (ml ? 'മാറ്റങ്ങൾ സേവ് ചെയ്യുക' : 'Save changes')}
          </button>
        </form>
      </section>
    </AreaShell>
  );
}
