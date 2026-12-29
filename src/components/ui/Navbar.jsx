import { useEffect, useState, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Globe2, LogIn, Menu, X, LayoutDashboard } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { NotificationBell } from './NotificationBell';
import { Brand } from './BrandLogo';

export function Navbar() {
  const { user } = useAuth();
  const { lang, toggleLang } = useLang();
  const ml = lang === 'ml';
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const header = useRef(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = e => {
      if (e.key === 'Escape') {
        setOpen(false);
        menu.current?.focus();
      } else if (!header.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [open]);

  const links = [
    ['/', ml ? 'ഹോം' : 'Home'],
    ['/leaderboard', ml ? 'സ്കോർബോർഡ്' : 'Scoreboard'],
    ['/areas', ml ? 'കമ്മിറ്റികൾ' : 'Committees'],
    ['/works', ml ? 'പ്രവർത്തനങ്ങൾ' : 'Activities'],
    ['/help', ml ? 'സഹായം' : 'Help'],
  ];
  const admin = user?.role === 'admin';
  const portal = user ? (admin ? '/admin' : '/area') : '/login';
  const label = user ? (admin ? (ml ? 'അഡ്മിൻ' : 'Admin panel') : (ml ? 'എന്റെ പേജ്' : 'My dashboard')) : (ml ? 'ലോഗിൻ' : 'Log in');
  const Icon = user ? LayoutDashboard : LogIn;

  return (
    <header ref={header} className="site-header no-print">
      <div className="portal-wrap header-inner">
        <Link to="/" onClick={() => setOpen(false)} aria-label="SKSSF Twalaba Wing Calicut"><Brand /></Link>
        <nav id="site-navigation" className={'primary-nav' + (open ? ' is-open' : '')} aria-label="Main">
          {links.map(([url, name]) =>
            <NavLink key={url} to={url} end={url === '/'} onClick={() => setOpen(false)}>{name}</NavLink>
          )}
          <button onClick={toggleLang} className="language-button mobile-language"><Globe2 size={17} />{ml ? 'English' : 'മലയാളം'}</button>
        </nav>
        <div className="header-actions">
          <button type="button" onClick={toggleLang} className="language-button desktop-language"
            aria-label={ml ? 'Switch to English' : 'Switch to Malayalam'}>
            <Globe2 size={17} />{ml ? 'English' : 'മലയാളം'}
          </button>
          {user && !user.needsProfile && <NotificationBell />}
          <Link className="portal-btn header-login" to={portal}><Icon size={17} />{label}</Link>
          <button type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
            aria-controls="site-navigation" className="menu-trigger" ref={menu} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
