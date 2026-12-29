import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, BellRing, CheckCircle2, FileDown, Inbox, Mail, Megaphone, RefreshCw, Send, Trash2 } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { Modal } from '../../components/ui/Modal';
import { NotificationList, refreshNotifications } from '../../components/ui/NotificationBell';
import { apiRequest } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

const tabs = [
  ['notices', 'Announcements', Megaphone],
  ['inbox', 'Help inbox', Inbox],
  ['alerts', 'Notifications', Bell],
  ['send', 'Send notification', Send],
];
const panel = 'liquid-glass-strong rounded-2xl p-5 sm:p-6 space-y-4 min-w-0 [overflow-wrap:anywhere]';
const title = 'font-display text-xl font-bold text-[#0E2436]';
const label = 'block text-sm font-semibold text-[#0E2436]';
const field = 'liquid-input mt-1.5 block w-full min-w-0 rounded-xl px-3 py-2.5 text-sm font-normal';
const primary = 'btn-civic inline-flex items-center justify-center gap-2 rounded-xl bg-[#08765D] px-4 py-3 text-sm font-bold text-white hover:bg-[#075845] disabled:opacity-60';
const secondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-[#0E2436]/15 bg-white px-4 py-2.5 text-sm font-bold text-[#0E2436] hover:bg-[#EFF9F5] disabled:opacity-60';

function HelpMessage({ request, onResolved }) {
  const { toast } = useToast();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const open = request.status === 'open';
  const guest = !request.requesterId;
  const mail = 'mailto:' + request.email + '?subject=' + encodeURIComponent('Re: ' + request.subject) + '&body=' + encodeURIComponent(reply);

  async function resolve(event) {
    event.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    try {
      await apiRequest('/api/admin/help-requests/' + request._id + '/resolve', {
        method: 'POST', body: { adminReply: reply.trim() },
      });
      toast(guest ? 'Resolution note saved.' : 'Reply sent to ' + request.name + '.');
      refreshNotifications();
      onResolved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={panel}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B6478]">
        <span className={'rounded-full px-2.5 py-1 font-bold ' + (open ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900')}>
          {open ? 'Open' : 'Resolved'}
        </span>
        <strong className="text-[#0E2436]">{request.name}</strong>
        {guest && <span>Guest</span>}
        {request.areaName && <span className="font-semibold text-[#08765D]">{request.areaName}</span>}
        <time className="sm:ml-auto">{formatDateTime(request.createdAt)}</time>
      </div>
      <div>
        <h3 className="font-bold text-[#0E2436]">{request.subject}</h3>
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#30495C]">{request.message}</p>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#4B6478]">
          <span>{request.email}</span>
          {request.phone && <span>{request.phone}</span>}
        </div>
      </div>
      {open ? (
        <form onSubmit={resolve}>
          <label className={label}>
            {guest ? 'Resolution note' : 'Your reply'}
            <textarea rows={3} required maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)}
              className={field} placeholder={guest ? 'Record how you handled this request.' : 'Reply privately to ' + request.name} />
          </label>
          <p className="mt-2 text-xs leading-relaxed text-[#4B6478]">
            {guest
              ? 'Guests have no portal inbox. Contact them by phone or email before resolving. Saving a note does not send email.'
              : 'The sender will receive a notification and see your reply in Help.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {guest && <a href={mail} className={secondary}><Mail size={16} /> Open email app</a>}
            <button type="submit" disabled={busy || !reply.trim()} className={primary}>
              <CheckCircle2 size={16} />
              {busy ? 'Saving…' : guest ? 'Mark resolved' : 'Send reply & resolve'}
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl bg-[#EFF9F5] p-4 text-sm text-[#075845]">
          <p className="mb-1 text-xs font-bold">{guest ? 'Resolution note' : 'Admin reply'} · {formatDateTime(request.resolvedAt)}</p>
          <p className="whitespace-pre-line">{request.adminReply}</p>
        </div>
      )}
    </article>
  );
}

export function AdminAnnouncementsPage() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'notices';
  const section = tabs.some(([key]) => key === tab) ? tab : 'notices';
  const selected = params.get('request');
  const status = params.get('status') || 'all';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const [items, setItems] = useState(null);
  const [recipients, setRecipients] = useState(null);
  const [inbox, setInbox] = useState({});
  const [inboxError, setInboxError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState('');
  const reload = () => setRefresh((n) => n + 1);

  useEffect(() => {
    if (section !== 'notices' && section !== 'send') return;
    const controller = new AbortController();
    if (section === 'send') setRecipients(null);
    apiRequest(section === 'send' ? '/api/admin/users' : '/api/admin/announcements', { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (section === 'notices') return setItems(data.announcements);
        const areas = data.areas.filter((area) => area.isActive);
        const users = data.users.filter((user) => user.role !== 'admin' && user.isActive &&
          (user.areaId ? user.areaId.isActive : user.role === 'member'));
        setRecipients({ areas, users: users.sort((a, b) => a.name.localeCompare(b.name)) });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (section === 'send') setRecipients({ error: err.message });
        else toast(err.message, 'error');
      });
    return () => controller.abort();
  }, [section, toast, refresh]);

  const query = section !== 'inbox' ? 'countOnly=1' : selected
    ? 'request=' + encodeURIComponent(selected) : new URLSearchParams({ status, page }).toString();

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const data = await apiRequest('/api/admin/help-requests?' + query, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setInbox({ ...data, query });
          setInboxError('');
        }
      } catch (err) {
        if (!controller.signal.aborted) setInboxError(err.message);
      }
    };
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 15000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [query, refresh]);

  async function submit(event, action) {
    event.preventDefault();
    const form = event.currentTarget;
    const { audience, ...data } = Object.fromEntries(new FormData(form));
    if (action === 'notify') {
      if (audience === 'all') data.recipientRole = 'all';
      else if (audience?.startsWith('user-')) data.recipientId = audience.slice(5);
      else if (audience?.startsWith('area-')) data.areaId = audience.slice(5);
      else return toast('Choose who should receive this notification.', 'error');
    }
    const actions = {
      publish: ['announcements', { ...data, pinned: Boolean(data.pinned), deadlineDate: data.deadlineDate || null }, 'Announcement published and sent to all users.'],
      notify: ['notifications/send', data, 'Notification sent.'],
      report: ['reports/dispatch-summary', data, 'Performance summary sent to all users.'],
      deadline: ['notifications/deadline-reminder', {}, 'Deadline reminder sent to all users.'],
    };
    const [path, body, success] = actions[action];
    setBusy(action);
    try {
      const response = await apiRequest('/api/admin/' + path, { method: 'POST', body });
      if (action === 'publish') {
        setItems((current) => [response.announcement, ...(current || [])].sort((a, b) => Number(b.pinned) - Number(a.pinned)));
      }
      form.reset();
      toast(success);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    setBusy('delete');
    try {
      await apiRequest('/api/admin/announcements/' + pendingDelete._id, { method: 'DELETE' });
      setItems((current) => current.filter((item) => item._id !== pendingDelete._id));
      setPendingDelete(null);
      toast('Announcement removed.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  }

  function showInbox(nextStatus, nextPage = 1) {
    setParams({ tab: 'inbox', status: nextStatus, page: String(nextPage) });
    window.scrollTo(0, 0);
  }

  return (
    <AdminShell title="Announcements & inbox" subtitle="Publish notices, reply to users and send notifications.">
      <nav aria-label="Messages" className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-[#0E2436]/10 bg-white p-1.5 sm:flex sm:w-fit sm:flex-wrap">
        {tabs.map(([key, text, Icon]) => (
          <button key={key} type="button" aria-current={section === key ? 'page' : undefined}
            onClick={() => setParams(key === 'notices' ? {} : { tab: key })}
            className={'flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold sm:px-4 sm:text-sm ' +
              (section === key ? 'bg-[#0E2436] text-white' : 'text-[#355163] hover:bg-[#EFF9F5]')}>
            <Icon size={16} aria-hidden="true" /> {text}
            {key === 'inbox' && inbox.openCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{inbox.openCount}</span>
            )}
          </button>
        ))}
      </nav>

      <section hidden={section !== 'notices'}>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <form onSubmit={(e) => submit(e, 'publish')} className={panel}>
            <h2 className={title}>New announcement</h2>
            <label className={label}>Title
              <input name="title" required minLength={3} maxLength={160} className={field} />
            </label>
            <label className={label}>Malayalam title (optional)
              <input name="titleMl" maxLength={200} lang="ml" className={field + ' font-ml'} />
            </label>
            <label className={label}>Message
              <textarea name="body" rows={5} required minLength={5} maxLength={2000} className={field} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Priority
                <select name="priority" className={field}>
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
              <label className={label}>Deadline (optional)
                <input type="date" name="deadlineDate" className={field} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#0E2436]">
              <input type="checkbox" name="pinned" className="size-4 accent-[#08765D]" /> Pin to the top of the homepage
            </label>
            <button type="submit" disabled={Boolean(busy)} className={primary}>
              <Megaphone size={17} /> {busy === 'publish' ? 'Publishing…' : 'Publish & notify all users'}
            </button>
          </form>
          <div className="min-w-0 space-y-4">
            <h2 className={title}>Published notices</h2>
            {items?.map((item) => (
              <article key={item._id} className={panel}>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className={'rounded-full px-2.5 py-1 capitalize ' + (item.priority === 'urgent'
                    ? 'bg-rose-100 text-rose-900' : item.priority === 'important' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900')}>
                    {item.priority}
                  </span>
                  {item.pinned && <span className="text-[#08765D]">Pinned</span>}
                  <button type="button" aria-label={'Delete ' + item.title} onClick={() => setPendingDelete(item)}
                    className="ml-auto rounded-lg p-2 text-[#4B6478] hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} /></button>
                </div>
                <div>
                  <h3 className="font-bold text-[#0E2436]">{item.title}</h3>
                  {item.titleMl && <p className="mt-1 font-ml text-sm text-[#4B6478]">{item.titleMl}</p>}
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#30495C]">{item.body}</p>
                </div>
                <p className="text-xs text-[#4B6478]">Posted {formatDateTime(item.createdAt)}
                  {item.deadlineDate && ' · Due ' + formatDate(item.deadlineDate, { timeZone: 'UTC' })}
                </p>
              </article>
            ))}
            {!items?.length && <div className={panel}>{items ? 'No announcements published yet.' : 'Loading notices…'}</div>}
          </div>
        </div>
      </section>

      {section === 'inbox' && (
        <section className="max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'open', 'resolved'].map((key) => (
              <button type="button" key={key} onClick={() => showInbox(key)} className={secondary}
                aria-pressed={!selected && status === key}>
                <span className={'capitalize ' + (!selected && status === key ? 'text-[#08765D] underline underline-offset-4' : '')}>
                  {key === 'all' ? 'All requests' : key}
                </span>
              </button>
            ))}
            <button type="button" aria-label="Refresh inbox" className="rounded-xl p-3 text-[#08765D] hover:bg-white" onClick={reload}><RefreshCw size={17} /></button>
          </div>
          {inboxError && <p role="alert" className="text-sm text-rose-800">{inboxError}</p>}
          {inbox.query === query ? (
            <>
              {inbox.requests.map((request) => <HelpMessage key={request._id} request={request} onResolved={reload} />)}
              {!inbox.requests.length && <div className={panel}>{selected ? 'Request unavailable.' : 'No requests here.'}</div>}
              {!selected && (
                <div className="flex gap-3">
                  {page > 1 && <button type="button" className={secondary} onClick={() => showInbox(status, page - 1)}>Previous</button>}
                  {inbox.hasMore && <button type="button" className={secondary} onClick={() => showInbox(status, page + 1)}>Next</button>}
                </div>
              )}
            </>
          ) : !inboxError && <p role="status">Loading messages…</p>}
        </section>
      )}

      {section === 'alerts' && <NotificationList />}

      <section hidden={section !== 'send'}>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <form onSubmit={(e) => submit(e, 'notify')} className={panel}>
            <h2 className={title}>Send a notification</h2>
            <p className="text-sm text-[#4B6478]">Recipients will see your message on their dashboard and in Notifications. It stays off the public homepage.</p>
            <label className={label}>Recipient
              <select name="audience" className={field + ' text-ellipsis'} required defaultValue="">
                <option disabled value="">Choose a user, committee or everyone</option>
                <option value="all">All users</option>
                {recipients?.users?.length > 0 && (
                  <optgroup label="Individual users">
                    {recipients.users.map((user) => <option key={user._id} value={'user-' + user._id}>{user.name} ({user.email})</option>)}
                  </optgroup>
                )}
                {recipients?.areas?.length > 0 && (
                  <optgroup label="Committees">
                    {recipients.areas.map((area) => <option key={area._id} value={'area-' + area._id}>{area.name} ({area.code})</option>)}
                  </optgroup>
                )}
              </select>
            </label>
            {!recipients && <p className="text-xs text-muted" role="status">Loading users and committees…</p>}
            {recipients?.error && (
              <p className="text-sm text-rose-800" role="alert">
                {recipients.error} <button type="button" className="underline" onClick={reload}>Retry</button>
              </p>
            )}
            <label className={label}>Type
              <select name="type" className={field}>
                <option value="announcement">General update</option>
                <option value="deadline">Deadline alert</option>
                <option value="ranking">Ranking update</option>
                <option value="approved">Approval notice</option>
              </select>
            </label>
            <label className={label}>Title
              <input name="title" required minLength={3} maxLength={160} className={field} />
            </label>
            <label className={label}>Message
              <textarea name="message" rows={4} required minLength={5} maxLength={2000} className={field} />
            </label>
            <button type="submit" disabled={Boolean(busy)} className={primary}><Send size={16} />{busy === 'notify' ? 'Sending…' : 'Send notification'}</button>
          </form>
          <div className="min-w-0 space-y-5">
            <form onSubmit={(e) => submit(e, 'report')} className={panel}>
              <h2 className={title}>Share a performance summary</h2>
              <p className="text-sm text-[#4B6478]">All users will receive a link to the scoreboard.</p>
              <label className={label}>Period
                <select name="period" className={field}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="overall">Overall</option>
                </select>
              </label>
              <label className={label}>Custom message (optional)
                <textarea name="note" rows={2} maxLength={2000} className={field} />
              </label>
              <button type="submit" disabled={Boolean(busy)} className={secondary}><FileDown size={16} />Send summary to all</button>
            </form>
            <form onSubmit={(e) => submit(e, 'deadline')} className={panel}>
              <h2 className={title}>Report deadline</h2>
              <button type="submit" disabled={Boolean(busy)} className={secondary}><BellRing size={16} />Remind all users</button>
            </form>
          </div>
        </div>
      </section>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Delete announcement?" widthClass="max-w-md">
        <p className="text-sm text-[#30495C] [overflow-wrap:anywhere]">
          This removes <strong>{pendingDelete?.title}</strong> from the homepage and all users’ notifications.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setPendingDelete(null)} className={secondary}>Cancel</button>
          <button type="button" onClick={remove} disabled={Boolean(busy)}
            className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white hover:bg-rose-800">Delete</button>
        </div>
      </Modal>
    </AdminShell>
  );
}
