import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, BellRing, Check, X } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { formatDateTime } from '../../lib/format';
import { notificationLink, useNotifications } from './NotificationBell';

export function UnreadNotice() {
  const ml = useLang().lang === 'ml';
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(null);
  const { feed, markRead, page } = useNotifications(1, { unreadOnly: true });
  const item = feed?.notifications[0];
  if (!item || item._id === dismissed) return null;

  async function open() {
    await markRead(item._id);
    navigate(notificationLink(item, page));
  }

  return (
    <section aria-live="polite" className="flex items-start gap-3 rounded-2xl border border-[#AFDACE] bg-[#EFF9F5] p-4 text-pine sm:p-5">
      <BellRing size={20} aria-hidden="true" className="mt-0.5 hidden shrink-0 text-leaf sm:block" />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <strong className="text-leaf">{ml ? 'പുതിയ അറിയിപ്പ്' : 'New notification'}</strong>
          <time className="text-muted" dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
        </div>
        <h2 className="mt-1 font-bold">{item.title}</h2>
        <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm leading-relaxed">{item.message}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-bold">
          <button type="button" onClick={open} className="inline-flex items-center gap-1 py-1 text-leaf hover:underline">
            {ml ? 'തുറക്കുക' : 'Open'} <ArrowUpRight size={15} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => markRead(item._id)} className="inline-flex items-center gap-1 py-1 hover:underline">
            <Check size={15} aria-hidden="true" />{ml ? 'വായിച്ചതായി അടയാളപ്പെടുത്തുക' : 'Mark read'}
          </button>
        </div>
      </div>
      <button type="button" onClick={() => setDismissed(item._id)} aria-label={ml ? 'അറിയിപ്പ് മറയ്ക്കുക' : 'Dismiss notification'}
        className="-m-1.5 rounded-lg p-2 text-muted hover:bg-white hover:text-pine">
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}
