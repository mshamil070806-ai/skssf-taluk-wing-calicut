import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  X,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { MobileBottomNav } from './MobileBottomNav';

export function DashboardShell({ roleLabel, navItems, mobileNavItems = null, children, title, subtitle, headerActions }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const close = event => { if (event.key === 'Escape') setSidebarOpen(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col liquid-ambient-dark text-white border-r border-white/15">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/12">
        <Link to="/" className="flex items-center gap-2.5 min-w-0" translate="no">
          <BrandLogo size={38} />
          <div className="min-w-0">
            <span className="block text-sm font-bold leading-tight">
              <strong className="block font-display text-lg">SKSSF</strong> Twalaba Wing Calicut
            </span>
            <span className="block pt-1 text-[11px] font-semibold text-[#f6d089]">
              {roleLabel}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden rounded-lg p-1.5 text-white/70 hover:bg-white/12 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.exact
              ? location.pathname === item.to
              : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-white/14 text-white border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                  : 'text-white/75 border border-transparent hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#5EEAD4]' : 'text-white/55 group-hover:text-white/85'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FF6B57] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
              {active && !item.badge && <ChevronRight className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/12 p-4 space-y-3">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-xl border border-white/16 bg-white/6 px-3 py-2 text-xs font-medium text-white/85 hover:bg-white/12 hover:text-white transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          View homepage
        </Link>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-white/55 truncate">{user?.area?.name || user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="shrink-0 rounded-xl p-2 text-white/65 hover:bg-[#BE123C]/22 hover:text-[#FDA4AF] transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex liquid-ambient-light text-[#10283B]">
      {/* Desktop Frosted Sapphire Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[260px] lg:flex-col z-40">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-[#091A28]/70 backdrop-blur-xs"
          />
          <div className="relative z-10 w-[274px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        <header className="sticky top-0 z-30 px-3 sm:px-6 lg:px-8 pt-3">
          <div className="liquid-nav-light rounded-2xl flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
            <div className="flex items-center gap-3 min-w-0 flex-1 basis-40">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar navigation"
                className="shrink-0 lg:hidden rounded-xl border border-[#0E2436]/12 bg-white/65 p-2 text-[#0E2436]"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-pine wrap-anywhere leading-tight">
                  {title}
                </h1>
                {subtitle && <p className="text-xs sm:text-sm text-[#4B6478] line-clamp-2 wrap-anywhere">{subtitle}</p>}
              </div>
            </div>
            {headerActions && <div className="flex items-center gap-2.5 flex-wrap ml-auto">{headerActions}</div>}
          </div>
        </header>

        <main id="main-content" className="flex-1 px-3 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {mobileNavItems && (
        <MobileBottomNav
          portalMode
          items={mobileNavItems}
          onAction={(action) => {
            if (action === 'open-menu') setSidebarOpen(true);
          }}
        />
      )}
    </div>
  );
}
