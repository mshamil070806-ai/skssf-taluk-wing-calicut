import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LangProvider } from './context/LangContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { ToastProvider } from './context/ToastContext';
import { SmoothScroll } from './components/motion/SmoothScroll';
import { ScrollProgressRail } from './components/motion/ScrollProgressRail';
import { MobileBottomNav } from './components/ui/MobileBottomNav';
import { PwaInstallBanner } from './components/ui/PwaInstallBanner';

import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AreasDirectoryPage } from './pages/AreasDirectoryPage';
import { AreaProfilePage } from './pages/AreaProfilePage';
import { WorksVotingPage } from './pages/WorksVotingPage';
import { HelpPage } from './pages/HelpPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

import { AreaProfileSettingsPage } from './pages/area/AreaProfileSettingsPage';
import { AreaDashboardPage } from './pages/area/AreaDashboardPage';
import { AreaSubmitReportPage } from './pages/area/AreaSubmitReportPage';
import { AreaReportsPage } from './pages/area/AreaReportsPage';
import { AreaScoresPage } from './pages/area/AreaScoresPage';
import { AreaNotificationsPage } from './pages/area/AreaNotificationsPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminAreasPage } from './pages/admin/AdminAreasPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminEvaluationsPage } from './pages/admin/AdminEvaluationsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';
import { AdminAuditPage } from './pages/admin/AdminAuditPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const from = location.pathname + location.search;
  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center liquid-ambient-light text-sm font-semibold text-[#0E2436]">
        Verifying session…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from }} replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/area'} replace />;
  }
  if (user.needsProfile && location.pathname !== '/area/profile') {
    return <Navigate to="/area/profile" state={{ from }} replace />;
  }
  return children;
}

function ScrollManager({ children }) {
  const location = useLocation();
  const isDashboard = /^\/(area|admin)(\/|$)/.test(location.pathname);
  const isAuthPage = ['/login', '/register', '/forgot-password'].includes(location.pathname) || location.pathname.startsWith('/reset-password/');

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
    } else {
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.pathname, location.hash]);

  return (
    <SmoothScroll enabled={!isDashboard && !isAuthPage}>
      {!isDashboard && !isAuthPage && <ScrollProgressRail />}
      {children}
      {!isDashboard && !isAuthPage && (
        <>
          <PwaInstallBanner />
          <MobileBottomNav />
        </>
      )}
    </SmoothScroll>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <SiteConfigProvider>
        <LangProvider>
          <AuthProvider>
            <ToastProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-lg focus:bg-[#0E2436] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
              >
                Skip to main content
              </a>
              <ScrollManager>
                <Routes>
                  {/* Public Routes (Gallery disabled & removed) */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/areas" element={<AreasDirectoryPage />} />
                  <Route path="/areas/:slug" element={<AreaProfilePage />} />
                  <Route path="/works" element={<WorksVotingPage />} />
                  <Route path="/help" element={<HelpPage />} />
                  <Route path="/login" element={<LoginPage defaultMode="login" />} />
                  <Route path="/register" element={<LoginPage defaultMode="register" />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                  <Route path="/gallery" element={<Navigate to="/" replace />} />

                  {/* Area Committee & Member Portal */}
                  <Route path="/area/profile" element={<RequireRole roles={['area', 'member']}><AreaProfileSettingsPage /></RequireRole>} />
                  <Route path="/area" element={<RequireRole roles={['area', 'member']}><AreaDashboardPage /></RequireRole>} />
                  <Route path="/area/submit" element={<RequireRole roles={['area', 'member', 'admin']}><AreaSubmitReportPage /></RequireRole>} />
                  <Route path="/area/reports" element={<RequireRole roles={['area', 'member']}><AreaReportsPage /></RequireRole>} />
                  <Route path="/area/reports/:id/edit" element={<RequireRole roles={['area', 'member', 'admin']}><AreaSubmitReportPage /></RequireRole>} />
                  <Route path="/area/scores" element={<RequireRole roles={['area', 'member']}><AreaScoresPage /></RequireRole>} />
                  <Route path="/area/notifications" element={<RequireRole roles={['area', 'member']}><AreaNotificationsPage /></RequireRole>} />
                  <Route path="/area/help" element={<RequireRole roles={['area', 'member', 'admin']}><HelpPage portal="area" /></RequireRole>} />

                  {/* District Admin Central Panel */}
                  <Route path="/admin" element={<RequireRole roles={['admin']}><AdminDashboardPage /></RequireRole>} />
                  <Route path="/admin/areas" element={<RequireRole roles={['admin']}><AdminAreasPage /></RequireRole>} />
                  <Route path="/admin/users" element={<RequireRole roles={['admin']}><AdminUsersPage /></RequireRole>} />
                  <Route path="/admin/evaluations" element={<RequireRole roles={['admin']}><AdminEvaluationsPage /></RequireRole>} />
                  <Route path="/admin/analytics" element={<RequireRole roles={['admin']}><AdminAnalyticsPage /></RequireRole>} />
                  <Route path="/admin/announcements" element={<RequireRole roles={['admin']}><AdminAnnouncementsPage /></RequireRole>} />
                  <Route path="/admin/audit" element={<RequireRole roles={['admin']}><AdminAuditPage /></RequireRole>} />
                  <Route path="/admin/settings" element={<RequireRole roles={['admin']}><AdminSettingsPage /></RequireRole>} />
                  <Route path="/admin/help" element={<RequireRole roles={['admin']}><HelpPage portal="admin" /></RequireRole>} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ScrollManager>
            </ToastProvider>
          </AuthProvider>
        </LangProvider>
      </SiteConfigProvider>
    </BrowserRouter>
  );
}
