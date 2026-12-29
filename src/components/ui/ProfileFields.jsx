import { useLang } from '../../context/LangContext';

export const accountInput = 'liquid-input w-full rounded-xl px-3.5 py-2.5 text-base font-normal';
export const accountLabel = 'block text-sm font-bold text-pine mb-1.5';

export function ProfileFields({ user }) {
  const ml = useLang().lang === 'ml';
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="profile-name" className={accountLabel}>{ml ? 'മുഴുവൻ പേര്' : 'Full name'}</label>
        <input id="profile-name" name="name" type="text" required minLength={2} maxLength={120}
          autoComplete="name" defaultValue={user?.name} className={accountInput} />
      </div>
      <div>
        <label htmlFor="profile-phone" className={accountLabel}>{ml ? 'ഫോൺ നമ്പർ' : 'Phone number'}</label>
        <input id="profile-phone" name="phone" type="tel" required minLength={7} maxLength={30}
          autoComplete="tel" defaultValue={user?.phone} className={accountInput} />
      </div>
    </div>
  );
}
