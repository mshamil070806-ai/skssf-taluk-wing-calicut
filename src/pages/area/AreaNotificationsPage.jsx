import { useState } from 'react';
import { NotificationList } from '../../components/ui/NotificationBell';
import { AreaShell } from './AreaShell';

export function AreaNotificationsPage() {
  const [unread, setUnread] = useState(0);
  return (
    <AreaShell
      title="Notifications"
      subtitle="Report decisions, marks, announcements and replies from the admin."
      unreadCount={unread}
    >
      <NotificationList onUnread={setUnread} />
    </AreaShell>
  );
}
