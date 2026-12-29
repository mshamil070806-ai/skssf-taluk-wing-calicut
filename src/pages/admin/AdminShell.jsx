import {
  LayoutDashboard,
  Building2,
  ClipboardCheck,
  BarChart3,
  Megaphone,
  Users,
  ShieldAlert,
  Settings,
  HelpCircle,
  Menu,
} from 'lucide-react';
import { DashboardShell } from '../../components/ui/DashboardShell';
import { NotificationBell } from '../../components/ui/NotificationBell';
import { useLiveData } from '../../lib/useLiveData';

export const ADMIN_NAV = (pendingCount = 0) => [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/admin/evaluations', label: 'Review reports', icon: ClipboardCheck, badge: pendingCount },
  { to: '/admin/areas', label: 'Committees', icon: Building2 },
  { to: '/admin/users', label: 'Users & access', icon: Users },
  { to: '/admin/announcements', label: 'Notifications & inbox', icon: Megaphone },
  { to: '/admin/analytics', label: 'Analytics & exports', icon: BarChart3 },
  { to: '/admin/audit', label: 'Audit & backups', icon: ShieldAlert },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/help', label: 'Help center', icon: HelpCircle },
];

export function AdminShell({ title, subtitle, pendingCount, headerActions, children }) {
  const { data } = useLiveData(pendingCount == null ? '/api/admin/reports/pending-count' : null, 15000);
  const pending = pendingCount ?? data?.pendingCount ?? 0;
  const mobileNav = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
    { to: '/admin/evaluations', label: 'Review', icon: ClipboardCheck, badge: pending },
    { to: '/admin/areas', label: 'Areas', icon: Building2 },
    { to: '/admin/users', label: 'Users', icon: Users },
    { key: 'more', action: 'open-menu', label: 'More', icon: Menu },
  ];

  return (
    <DashboardShell
      roleLabel="Administrator"
      navItems={ADMIN_NAV(pending)}
      mobileNavItems={mobileNav}
      title={title}
      subtitle={subtitle}
      headerActions={<>{headerActions}<NotificationBell /></>}
    >
      {children}
    </DashboardShell>
  );
}
