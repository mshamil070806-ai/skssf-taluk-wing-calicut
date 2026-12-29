import { useState } from 'react';
import { NotificationList } from '../../components/ui/NotificationBell';
import { useLang } from '../../context/LangContext';
import { AreaShell } from './AreaShell';

export function AreaNotificationsPage() {
  const [unread, setUnread] = useState(0);
  const ml = useLang().lang === 'ml';
  return (
    <AreaShell
      title={ml ? 'അറിയിപ്പുകൾ' : 'Notifications'}
      subtitle={ml ? 'റിപ്പോർട്ടുകളുടെ നില, മാർക്ക്, അഡ്മിന്റെ അറിയിപ്പുകൾ, മറുപടികൾ.' : 'Report decisions, marks, announcements and replies from the admin.'}
      unreadCount={unread}
    >
      <NotificationList onUnread={setUnread} />
    </AreaShell>
  );
}
