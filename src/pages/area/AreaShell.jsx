import { useState } from 'react';
import { LayoutDashboard, FilePlus2, ClipboardList, Award, Bell, HelpCircle, UserRound, Info } from 'lucide-react';
import { DashboardShell } from '../../components/ui/DashboardShell';
import { NotificationBell } from '../../components/ui/NotificationBell';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { AdminShell } from '../admin/AdminShell';

export function AreaShell({ title, subtitle, unreadCount = 0, headerActions, children }) {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  const [unread, setUnread] = useState(null);
  if (user.role === 'admin') {
    return <AdminShell title={title} subtitle={subtitle} headerActions={headerActions}>{children}</AdminShell>;
  }
  const nav = [
    { to: '/area', label: ml ? 'ഡാഷ്ബോർഡ്' : 'Dashboard', icon: LayoutDashboard, exact: true, short: ml ? 'ഹോം' : 'Home' },
    { to: '/area/submit', label: ml ? 'റിപ്പോർട്ട് നൽകുക' : 'Submit report', icon: FilePlus2, short: ml ? 'നൽകുക' : 'Submit' },
    { to: '/area/reports', label: ml ? 'എന്റെ റിപ്പോർട്ടുകൾ' : 'My reports', icon: ClipboardList, short: ml ? 'റിപ്പോർട്ട്' : 'Reports' },
    { to: '/area/scores', label: ml ? 'മാർക്കും റാങ്കും' : 'Marks & rank', icon: Award, short: ml ? 'മാർക്ക്' : 'Marks' },
    { to: '/area/notifications', label: ml ? 'അറിയിപ്പുകൾ' : 'Notifications', icon: Bell, badge: unread ?? unreadCount, short: ml ? 'അറിയിപ്പ്' : 'Alerts' },
    { to: '/area/profile', label: ml ? 'എന്റെ പ്രൊഫൈൽ' : 'My profile', icon: UserRound },
    { to: '/area/help', label: ml ? 'സഹായം' : 'Help', icon: HelpCircle },
    { to: '/area/help#about', label: ml ? 'ത്വലബ വിംഗിനെക്കുറിച്ച്' : 'About Twalaba', icon: Info },
  ];
  return (
    <DashboardShell
      roleLabel={ml ? 'അംഗങ്ങളുടെ പോർട്ടൽ' : 'Member portal'}
      navItems={user.needsProfile ? nav.slice(5) : nav}
      mobileNavItems={user.needsProfile ? null : nav.filter(item => item.short).map(item => ({ ...item, label: item.short }))}
      title={title}
      subtitle={subtitle}
      headerActions={<>{headerActions}{!user.needsProfile && <NotificationBell onUnread={setUnread} />}</>}
    >
      {children}
    </DashboardShell>
  );
}
