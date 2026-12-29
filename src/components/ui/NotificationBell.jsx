import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight, Award, Bell, Check, CheckCheck, CheckCircle2, ClipboardList,
  Clock, Megaphone, MessageCircle, RefreshCw, Trophy, X, XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

const icons = {
  approved: CheckCircle2, rejected: XCircle, scored: Award, submitted: ClipboardList,
  deadline: Clock, help: MessageCircle, ranking: Trophy, announcement: Megaphone,
};

export function refreshNotifications() {
  window.dispatchEvent(new Event('notifications-changed'));
}

export function notificationLink(item, page) {
  const internal = /^\/[a-z0-9]/i.test(item.link) && !item.link.includes('\\');
  if (internal && item.link !== page) return item.link;
  return page + (page.includes('?') ? '&' : '?') + 'notification=' + item._id;
}

export function useNotifications(limit, { onUnread, unreadOnly = false, selected = '' } = {}) {
  const { user } = useAuth();
  const owner = user?.needsProfile ? null : user?.id;
  const { toast } = useToast();
  const admin = user?.role === 'admin';
  const path = admin ? '/api/admin/notifications' : '/api/area/notifications';
  const [before, setBefore] = useState('');
  const [feed, setFeed] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh((n) => n + 1), []);

  // Keep the bell and open inbox current, without polling background tabs.
  useEffect(() => {
    if (!owner) return;
    const check = () => { if (!document.hidden) reload(); };
    const timer = setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    window.addEventListener('notifications-changed', reload);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
      window.removeEventListener('notifications-changed', reload);
    };
  }, [owner, reload]);

  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ limit });
    if (selected) params.set('notification', selected);
    else if (before) params.set('before', before);
    if (unreadOnly) params.set('unreadOnly', '1');
    apiRequest(path + '?' + params, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setError('');
        setFeed({ ...data, owner, selected });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [path, owner, before, refresh, limit, unreadOnly, selected]);

  const current = owner && feed?.owner === owner && feed.selected === selected ? feed : null;
  useEffect(() => {
    if (current) onUnread?.(current.unreadCount);
  }, [current, onUnread]);

  async function markRead(id) {
    try {
      await apiRequest(path + (id ? '/' + id + '/read' : '/read-all'), { method: 'POST' });
      refreshNotifications();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function changePage(cursor) {
    setFeed(null);
    setBefore(cursor);
    window.scrollTo(0, 0);
  }

  return {
    feed: current,
    error, reload, markRead, before, changePage, selected,
    page: admin ? '/admin/announcements?tab=alerts' : '/area/notifications',
  };
}

function NotificationRows({ state, close }) {
  const { feed, error, reload, markRead, before, changePage, page, selected } = state;
  const navigate = useNavigate();
  const ml = useLang().lang === 'ml';
  const notifications = feed?.notifications || [];
  const compact = Boolean(close);

  async function open(item, link) {
    if (!item.isRead) await markRead(item._id);
    if (!link) return;
    close?.();
    navigate(link);
  }

  return (
    <>
      {error && (
        <div role="alert" className="p-4 text-sm text-rose-800">
          {error}
          <button type="button" className="ml-2 font-bold underline" onClick={reload}>{ml ? 'വീണ്ടും ശ്രമിക്കുക' : 'Retry'}</button>
        </div>
      )}
      {!error && !notifications.length && (
        <p className="px-6 py-10 text-center text-sm text-[#4B6478]" role="status">
          {!feed ? (ml ? 'അറിയിപ്പുകൾ പരിശോധിക്കുന്നു…' : 'Checking notifications…')
            : selected ? (ml ? 'ഈ അറിയിപ്പ് ലഭ്യമല്ല.' : 'This notification is no longer available.')
            : (ml ? 'അറിയിപ്പുകളൊന്നുമില്ല.' : 'No notifications yet.')}
        </p>
      )}
      <ul className="divide-y divide-[#0E2436]/10">
        {notifications.map((item) => {
          const Icon = icons[item.type] || Bell;
          const target = notificationLink(item, page);
          const link = !compact && target.startsWith(page) ? '' : target;
          const focus = !compact && item._id === selected;
          return (
            <li key={item._id} className={'flex items-start gap-2 ' + (compact ? 'px-4 py-3' : 'p-4 sm:p-5') +
              (focus ? ' bg-amber-50' : item.isRead ? '' : ' bg-[#EFF9F5]')}>
              <div className={'mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full ' +
                (item.type === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-[#DDF1E9] text-[#08765D]')}>
                <Icon size={17} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 text-left [overflow-wrap:anywhere]">
                {!item.isRead && <span className="sr-only">{ml ? 'വായിച്ചിട്ടില്ല' : 'Unread'}</span>}
                {link ? (
                  <button type="button" onClick={() => open(item, link)}
                    className="block w-full text-left text-sm font-bold text-[#0E2436] hover:text-[#08765d] hover:underline">
                    {item.title} <ArrowUpRight size={14} className="inline" aria-hidden="true" />
                  </button>
                ) : (
                  <p className="text-sm font-bold text-[#0E2436]">{item.title}</p>
                )}
                <p className={'mt-1 whitespace-pre-line leading-relaxed text-[#355163] ' + (compact ? 'line-clamp-2 text-xs' : 'text-sm')}>
                  {item.message}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#536878]">
                  <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  {!item.isRead && (
                    <button type="button" onClick={() => markRead(item._id)}
                      className="inline-flex items-center gap-1 py-1 font-bold text-[#08765D] hover:underline">
                      <Check size={14} aria-hidden="true" /> {ml ? 'വായിച്ചതായി അടയാളപ്പെടുത്തുക' : 'Mark read'}
                    </button>
                  )}
                </div>
              </div>
              {!item.isRead && <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#08765D]" />}
            </li>
          );
        })}
      </ul>
      {selected && (
        <button type="button" onClick={() => { changePage(''); navigate(page, { replace: true }); }}
          className="w-full border-t border-[#0E2436]/10 p-4 text-sm font-bold text-leaf hover:bg-[#EFF9F5]">
          {ml ? 'എല്ലാ അറിയിപ്പുകളും കാണുക' : 'View all notifications'}
        </button>
      )}
      {!compact && !selected && (before || feed?.hasMore) && (
        <div className="flex justify-between border-t border-[#0E2436]/10 p-4 text-sm font-bold text-[#08765D]">
          {before && <button type="button" onClick={() => changePage('')}>{ml ? 'പുതിയവ' : 'Back to latest'}</button>}
          {feed?.hasMore && (
            <button type="button" className="ml-auto" onClick={() => changePage(notifications.at(-1)._id)}>{ml ? 'പഴയ അറിയിപ്പുകൾ' : 'Older notifications'}</button>
          )}
        </div>
      )}
    </>
  );
}

function FeedHeader({ state, close }) {
  const ml = useLang().lang === 'ml';
  const count = state.feed?.unreadCount ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#0E2436]/10 px-4 py-3">
      <h2 className="mr-auto text-base font-bold text-[#0E2436]">
        {close ? (ml ? 'അറിയിപ്പുകൾ' : 'Notifications') : count + (ml ? ' എണ്ണം വായിച്ചിട്ടില്ല' : ' unread')}
      </h2>
      {!state.selected && state.feed?.unreadCount > 0 && (
        <button type="button" onClick={() => state.markRead()}
          className="inline-flex items-center gap-1 py-1 text-xs font-bold text-[#08765D] hover:underline">
          <CheckCheck size={16} aria-hidden="true" /> {ml ? 'എല്ലാം വായിച്ചതായി അടയാളപ്പെടുത്തുക' : 'Mark all read'}
        </button>
      )}
      <button type="button" onClick={close || state.reload} aria-label={close ? (ml ? 'അടയ്ക്കുക' : 'Close notifications') : (ml ? 'പുതുക്കുക' : 'Refresh notifications')}
        className="rounded-lg p-2 text-[#355163] hover:bg-[#EFF9F5]">
        {close ? <X size={18} aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}

export function NotificationList({ onUnread }) {
  const selected = new URLSearchParams(useLocation().search).get('notification') || '';
  const state = useNotifications(25, { onUnread, selected });
  return (
    <section className="max-w-3xl overflow-hidden rounded-2xl border border-[#0E2436]/10 bg-white">
      <FeedHeader state={state} />
      <NotificationRows state={state} />
    </section>
  );
}

export function NotificationBell({ dark = false, onUnread }) {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  const state = useNotifications(7, { onUnread });
  const unread = state.feed?.unreadCount || 0;
  const dialog = useRef(null);
  const navigate = useNavigate();
  const close = () => dialog.current?.close();
  if (!user || user.needsProfile) return null;

  return (
    <>
      <button type="button" aria-label={ml ? 'അറിയിപ്പുകൾ, ' + unread + ' എണ്ണം വായിച്ചിട്ടില്ല' : 'Notifications, ' + unread + ' unread'} aria-haspopup="dialog"
        onClick={() => { state.reload(); dialog.current.showModal(); }}
        className={'relative grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors ' +
          (dark ? 'border-white/20 text-white hover:bg-white/10' : 'border-[#0E2436]/15 bg-white text-[#0E2436] hover:border-[#08765D]')}>
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-[#08765D] px-1 text-[10px] font-bold leading-5 text-white ring-2 ring-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {createPortal(
        <dialog ref={dialog} aria-label={ml ? 'അറിയിപ്പുകൾ' : 'Notifications'}
          className="fixed inset-auto right-3 top-16 m-0 max-h-[80dvh] w-[min(400px,calc(100vw-24px))] rounded-2xl border border-[#0E2436]/10 bg-white shadow-2xl backdrop:bg-[#0E2436]/25 sm:right-6 sm:top-20"
          onClick={(event) => { if (event.target === dialog.current) close(); }}>
          <div className="flex max-h-[80dvh] flex-col">
            <FeedHeader state={state} close={close} />
            <div className="min-h-0 overflow-y-auto overscroll-contain" data-lenis-prevent>
              <NotificationRows state={state} close={close} />
            </div>
            <button type="button" onClick={() => { close(); navigate(state.page); }}
              className="shrink-0 border-t border-[#0E2436]/10 px-4 py-3 text-sm font-bold text-[#08765D] hover:bg-[#EFF9F5]">
              {ml ? 'എല്ലാ അറിയിപ്പുകളും കാണുക' : 'View all notifications'}
            </button>
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
}
