import { Link, useLocation } from 'react-router-dom';
import { Home, Trophy, Building2, Layers, LogIn, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';

/**
 * Floating frosted bottom tab bar for phone viewports.
 * - Pass custom `items` for Area / Admin portals (shown below lg).
 * - Omit `items` for public pages (shown below md).
 */
export function MobileBottomNav({ items = null, onAction = null, portalMode = false }) {
  const { user } = useAuth();
  const { lang } = useLang();
  const location = useLocation();

  const publicItems = [
    { to: '/', label: lang === 'ml' ? 'ഹോം' : 'Home', icon: Home, exact: true },
    { to: '/leaderboard', label: lang === 'ml' ? 'റാങ്ക്' : 'Rank', icon: Trophy },
    { to: '/areas', label: lang === 'ml' ? 'ഏരിയ' : 'Areas', icon: Building2 },
    { to: '/works', label: lang === 'ml' ? 'വർക്ക്' : 'Works', icon: Layers },
    user
      ? {
          to: user.role === 'admin' ? '/admin' : '/area',
          label: user.role === 'admin' ? (lang === 'ml' ? 'അഡ്മിൻ' : 'Admin') : lang === 'ml' ? 'പോർട്ടൽ' : 'Portal',
          icon: user.role === 'admin' ? ShieldCheck : LayoutDashboard,
        }
      : { to: '/login', label: lang === 'ml' ? 'ലോഗിൻ' : 'Login', icon: LogIn },
  ];

  const navItems = items || publicItems;
  const visibilityClass = portalMode ? 'lg:hidden' : 'md:hidden';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className={`${visibilityClass} no-print fixed bottom-0 left-0 right-0 z-40 px-2.5 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))] pointer-events-none`}
    >
      <div className="pointer-events-auto mx-auto max-w-md rounded-2xl liquid-nav-light border border-white/90 shadow-[0_14px_38px_-14px_rgba(14,36,54,0.34)] grid grid-cols-5 items-stretch px-1 py-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.to &&
            (item.exact
              ? location.pathname === item.to
              : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));

          const inner = (
            <span
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 min-h-[48px] transition-colors ${
                active ? 'bg-[#0E2436] text-white shadow-sm' : 'text-[#4B6478] active:bg-[#0E2436]/8'
              }`}
            >
              <span className="relative">
                <Icon
                  className={`h-[18px] w-[18px] ${active ? 'text-[#5EEAD4]' : ''}`}
                  aria-hidden="true"
                />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-[#FF6B57] px-1 text-[9px] font-extrabold text-white tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] font-bold leading-none truncate max-w-full ${
                  lang === 'ml' ? 'font-ml text-[9.5px]' : ''
                }`}
              >
                {item.label}
              </span>
            </span>
          );

          if (item.action) {
            return (
              <button
                key={item.key || item.label}
                type="button"
                onClick={() => onAction?.(item.action)}
                className="min-w-0 focus:outline-none"
              >
                {inner}
              </button>
            );
          }

          return (
            <Link key={item.to} to={item.to} className="min-w-0">
              {inner}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
