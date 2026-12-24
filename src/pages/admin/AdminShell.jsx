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

export const ADMIN_NAV = (pendingCount = 0) => [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/admin/evaluations', label: 'Reports & Scoring', icon: ClipboardCheck, badge: pendingCount },
  { to: '/admin/areas', label: 'Area Management', icon: Building2 },
  { to: '/admin/users', label: 'Users & Access', icon: Users },
  { to: '/admin/announcements', label: 'Alerts & Inbox', icon: Megaphone },
  { to: '/admin/analytics', label: 'Analytics & Exports', icon: BarChart3 },
  { to: '/admin/audit', label: 'Audit & Backups', icon: ShieldAlert },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help Center', icon: HelpCircle },
];

export function AdminShell({ title, subtitle, pendingCount = 0, headerActions, children }) {
  const mobileNav = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
    { to: '/admin/evaluations', label: 'Review', icon: ClipboardCheck, badge: pendingCount },
    { to: '/admin/areas', label: 'Areas', icon: Building2 },
    { to: '/admin/users', label: 'Users', icon: Users },
    { key: 'more', action: 'open-menu', label: 'More', icon: Menu },
  ];

  return (
    <DashboardShell
      roleLabel="Taluk Admin"
      navItems={ADMIN_NAV(pendingCount)}
      mobileNavItems={mobileNav}
      title={title}
      subtitle={subtitle}
      headerActions={headerActions}
    >
      {children}
    </DashboardShell>
  );
}
