import {
  LayoutDashboard,
  FilePlus2,
  ClipboardList,
  Award,
  Bell,
  HelpCircle,
} from 'lucide-react';
import { DashboardShell } from '../../components/ui/DashboardShell';

export const AREA_NAV = (unreadCount = 0) => [
  { to: '/area', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/area/submit', label: 'Add Project / Report', icon: FilePlus2 },
  { to: '/area/reports', label: 'My Reports', icon: ClipboardList },
  { to: '/area/scores', label: 'Marks & Rank', icon: Award },
  { to: '/area/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
  { to: '/help', label: 'Help Center', icon: HelpCircle },
];

export function AreaShell({ title, subtitle, unreadCount = 0, headerActions, children }) {
  const mobileNav = [
    { to: '/area', label: 'Home', icon: LayoutDashboard, exact: true },
    { to: '/area/submit', label: 'Submit', icon: FilePlus2 },
    { to: '/area/reports', label: 'Reports', icon: ClipboardList },
    { to: '/area/scores', label: 'Marks', icon: Award },
    { to: '/area/notifications', label: 'Alerts', icon: Bell, badge: unreadCount },
  ];

  return (
    <DashboardShell
      roleLabel="Committee Portal"
      navItems={AREA_NAV(unreadCount)}
      mobileNavItems={mobileNav}
      title={title}
      subtitle={subtitle}
      headerActions={headerActions}
    >
      {children}
    </DashboardShell>
  );
}
