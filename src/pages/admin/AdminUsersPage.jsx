import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveData } from '../../lib/useLiveData';
import { UserPlus, Trash2, KeyRound, ShieldCheck, Search, Pencil } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { Modal } from '../../components/ui/Modal';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

const COMMITTEE_TYPES = [
  'Area Committee',
  'Sector Committee',
  'Unit Committee',
  'Ward Committee',
  'Special Wing',
];

const initialForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  role: 'member',
  committeeMode: 'new',
  areaId: '',
  newCommitteeName: '',
  newCommitteeNameMl: '',
  newCommitteeCode: '',
  newCommitteeType: 'Area Committee',
};

const roles = { member: 'Member', area: 'Coordinator', admin: 'Administrator' };

function AccountRole({ value, onChange }) {
  return (
    <label className="block text-xs font-bold text-ink">
      Account role
      <select value={value} onChange={e => onChange(e.target.value)}
        className="liquid-input mt-1 block w-full rounded-xl px-3 py-2 text-sm">
        {Object.entries(roles).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}

function CommitteeSelect({ areas, role, value, onChange }) {
  return (
    <label className="block text-xs font-bold text-ink">
      Committee {role === 'area' ? '*' : '(optional)'}
      <select value={value} required={role === 'area'} onChange={e => onChange(e.target.value)}
        className="liquid-input mt-1 block w-full rounded-xl px-3 py-2 text-sm">
        <option value="">{role === 'area' ? 'Choose a committee' : 'Individual account'}</option>
        {areas.map(a => (
          <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
        ))}
      </select>
    </label>
  );
}

export function AdminUsersPage() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const { data, error, refresh } = useLiveData('/api/admin/users', 30000);
  const areas = data?.areas.filter(a => a.isActive) || [];
  const selected = params.get('user');
  const users = data?.users.filter(user => {
    if (selected) return user._id === selected;
    return [user.name, user.email, user.phone, user.areaId?.name]
      .some(field => field?.toLowerCase().includes(search.trim().toLowerCase()));
  }) || [];
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [newPassword, setNewPassword] = useState('');

  function clearFilters() {
    setParams({}, { replace: true });
    setSearch('');
  }

  function closeCreate() {
    setCreateOpen(false);
    setForm(initialForm);
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const wantsNew = form.role === 'area' && form.committeeMode === 'new';
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: {
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          role: form.role,
          areaId: form.role === 'admin' || wantsNew ? null : form.areaId || null,
          createCommittee: wantsNew,
          newCommitteeName: form.newCommitteeName,
          newCommitteeNameMl: form.newCommitteeNameMl,
          newCommitteeCode: form.newCommitteeCode,
          newCommitteeType: form.newCommitteeType,
        },
      });
      toast(wantsNew ? 'Account and committee created.' : 'Account created.');
      closeCreate();
      clearFilters();
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await apiRequest(`/api/admin/users/${u._id}`, { method: 'PUT', body: { isActive: !u.isActive } });
      toast(`${u.name} marked ${!u.isActive ? 'active' : 'suspended'}.`);
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  async function saveAccess(event) {
    event.preventDefault();
    setBusy(true);
    const { user, role, areaId } = access;
    try {
      await apiRequest('/api/admin/users/' + user._id, {
        method: 'PUT', body: { role, areaId: role === 'admin' ? null : areaId || null },
      });
      toast('Access updated for ' + user.name + '.');
      setAccess(null);
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/users/${resetTarget._id}`, { method: 'PUT', body: { newPassword } });
      toast(`Password reset for ${resetTarget.email}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const isProtectedUser = (u) =>
    Boolean(u.isProtectedPrimary || u.isLastActiveAdmin || String(u._id) === String(currentUser?.id || currentUser?._id));

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.role === 'admin' && deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      toast('Type DELETE to confirm removing an Admin account.', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/admin/users/${deleteTarget._id}`, { method: 'DELETE' });
      toast(`Removed account ${deleteTarget.email}.`);
      setDeleteTarget(null);
      setDeleteConfirmText('');
      clearFilters();
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Users & access"
      headerActions={
        <button type="button" onClick={() => setCreateOpen(true)} aria-label="Add user" title="Add user"
          className="liquid-btn-coral inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold">
          <UserPlus size={16} aria-hidden="true" /> <span className="hidden sm:inline">Add user</span>
        </button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {selected ? (
          <button type="button" onClick={clearFilters} className="text-sm font-bold text-leaf hover:underline">Show all users</button>
        ) : (
          <label className="relative w-full max-w-lg">
            <Search size={17} className="absolute left-3 top-3 text-muted" aria-hidden="true" />
            <input type="search" value={search} onChange={event => setSearch(event.target.value)}
              aria-label="Search users" placeholder="Name, email, phone or committee"
              className="liquid-input w-full rounded-lg py-2.5 pl-10 pr-3 text-sm" />
          </label>
        )}
        {data && <span className="text-sm text-muted">{users.length} {users.length === 1 ? 'account' : 'accounts'}</span>}
      </div>
      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-800">
          {error} <button type="button" onClick={refresh} className="font-bold underline">Retry</button>
        </p>
      )}
      <div className="divide-y divide-[#dde6e2] rounded-2xl border border-[#dde6e2] bg-white">
        {!users.length && !error && (
          <p role="status" className="p-8 text-center text-sm text-muted">{data ? 'No matching users.' : 'Loading users…'}</p>
        )}
        {users.map(u => {
          const protectedAcc = isProtectedUser(u);
          return (
            <article key={u._id} className="grid items-center gap-x-5 gap-y-3 p-4 text-sm sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="min-w-0 wrap-anywhere">
                <h2 className="flex items-center gap-2 text-base font-bold text-pine">
                  {u.name}
                  {protectedAcc && <ShieldCheck size={17} className="shrink-0 text-leaf" aria-label="Protected account" />}
                </h2>
                <p className="text-muted">{u.email}</p>
                {u.phone && <p className="text-muted">{u.phone}</p>}
              </div>
              <div className="min-w-0 wrap-anywhere">
                <p className="font-semibold">
                  {roles[u.role]}
                  {u.role !== 'admin' && ' · ' + (u.areaId?.name || (u.role === 'member' ? 'Individual' : 'No committee'))}
                </p>
                <p className="mt-1 text-xs text-muted">{u.lastLoginAt ? 'Last sign-in ' + formatDateTime(u.lastLoginAt) : 'No sign-ins yet'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={protectedAcc} onClick={() => handleToggleActive(u)}
                  aria-label={(u.isActive ? 'Suspend ' : 'Activate ') + u.name}
                  title={protectedAcc ? 'Protected account' : u.isActive ? 'Suspend account' : 'Activate account'}
                  className={'rounded-lg px-3 py-2 text-xs font-bold ' + (u.isActive ? 'bg-[#eef6f0] text-leaf' : 'bg-rose-50 text-rose-800')}>
                  {u.isActive ? 'Active' : 'Suspended'}
                </button>
                {!protectedAcc && (
                  <button type="button" onClick={() => setAccess({ user: u, role: u.role, areaId: u.areaId?.isActive ? u.areaId._id : '' })}
                    aria-label={'Edit access for ' + u.name} className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd9d3] p-2 text-xs font-bold text-pine hover:border-leaf">
                    <Pencil size={14} aria-hidden="true" /> Edit access
                  </button>
                )}
                <button type="button" onClick={() => setResetTarget(u)} aria-label={'Reset password for ' + u.email}
                  title="Reset password" className="rounded-lg border border-[#cbd9d3] p-2 text-pine hover:border-leaf">
                  <KeyRound size={16} aria-hidden="true" />
                </button>
                {!protectedAcc && (
                  <button type="button" onClick={() => { setDeleteTarget(u); setDeleteConfirmText(''); }}
                    aria-label={'Delete ' + u.email} title="Delete account"
                    className="rounded-lg border border-[#cbd9d3] p-2 text-rose-800 hover:border-rose-800">
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <Modal open={Boolean(access)} onClose={() => setAccess(null)} title="Edit access" subtitle={access?.user.email} widthClass="max-w-md">
        {access && (
          <form onSubmit={saveAccess} className="space-y-4">
            <AccountRole value={access.role} onChange={role => setAccess({ ...access, role })} />
            {access.role !== 'admin' && (
              <CommitteeSelect areas={areas} role={access.role} value={access.areaId}
                onChange={areaId => setAccess({ ...access, areaId })} />
            )}
            {access.role === 'admin' && access.user.role !== 'admin' && (
              <p className="text-sm text-amber-800">This gives {access.user.name} full access to all reports, marks and user accounts.</p>
            )}
            <div className="flex justify-end gap-3 text-sm font-bold">
              <button type="button" onClick={() => setAccess(null)}>Cancel</button>
              <button type="submit" disabled={busy} className="liquid-btn-coral rounded-xl px-4 py-2">Save access</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title="Add user"
        subtitle="Members can submit their own work without a committee."
        widthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-name" className="block text-xs font-bold text-[#10283B] mb-1">Full name *</label>
              <input id="create-name" required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
            <div>
              <label htmlFor="create-phone" className="block text-xs font-bold text-[#10283B] mb-1">Phone</label>
              <input id="create-phone" type="tel" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-email" className="block text-xs font-bold text-[#10283B] mb-1">Email address *</label>
              <input id="create-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.org" className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
            <div>
              <label htmlFor="create-password" className="block text-xs font-bold text-[#10283B] mb-1">Password *</label>
              <input id="create-password" type="password" autoComplete="new-password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
          </div>
          <AccountRole value={form.role} onChange={role => setForm({ ...form, role, areaId: '' })} />
          {form.role === 'member' && (
            <CommitteeSelect areas={areas} role={form.role} value={form.areaId}
              onChange={areaId => setForm({ ...form, areaId })} />
          )}

          {form.role === 'area' && (
            <div className="rounded-2xl border border-[#0D9488]/30 bg-[#0D9488]/6 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F766E]">Committee Setup</span>
                <div className="inline-flex rounded-lg bg-white/80 p-0.5 border border-[#CFE3E0]">
                  <button
                    type="button"
                    disabled={areas.length === 0}
                    onClick={() => setForm({ ...form, committeeMode: 'existing' })}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold disabled:opacity-40 ${
                      form.committeeMode === 'existing' ? 'bg-[#0E2436] text-white' : 'text-[#4B6478]'
                    }`}
                  >
                    Existing ({areas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, committeeMode: 'new' })}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                      form.committeeMode === 'new' ? 'bg-[#0D9488] text-white' : 'text-[#4B6478]'
                    }`}
                  >
                    + Create New
                  </button>
                </div>
              </div>

              {form.committeeMode === 'existing' && areas.length > 0 ? (
                <CommitteeSelect areas={areas} role={form.role} value={form.areaId}
                  onChange={areaId => setForm({ ...form, areaId })} />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#10283B] mb-1">New Committee Name *</label>
                    <input required value={form.newCommitteeName} onChange={(e) => setForm({ ...form, newCommitteeName: e.target.value })} placeholder="e.g., West Zone Committee…" className="liquid-input w-full rounded-xl px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#10283B] mb-1">Malayalam Name</label>
                    <input value={form.newCommitteeNameMl} onChange={(e) => setForm({ ...form, newCommitteeNameMl: e.target.value })} className="font-ml liquid-input w-full rounded-xl px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#10283B] mb-1">Short Code</label>
                    <input maxLength={6} value={form.newCommitteeCode} onChange={(e) => setForm({ ...form, newCommitteeCode: e.target.value.toUpperCase() })} placeholder="WZC" className="liquid-input w-full rounded-xl px-3 py-2 text-xs uppercase" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#10283B] mb-1">Committee Type</label>
                    <select value={form.newCommitteeType} onChange={(e) => setForm({ ...form, newCommitteeType: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs">
                      {COMMITTEE_TYPES.map((ct) => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeCreate} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
            <button type="submit" disabled={busy} className="liquid-btn-coral rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60">{busy ? 'Saving…' : 'Create Account'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(resetTarget)} onClose={() => { setResetTarget(null); setNewPassword(''); }} title="Reset password" subtitle={resetTarget?.email} widthClass="max-w-sm">
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#10283B] mb-1">New Password (min 6 chars)</label>
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setResetTarget(null); setNewPassword(''); }} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#0E2436] px-4 py-2 text-xs font-bold text-white">{busy ? 'Saving…' : 'Update Password'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => { setDeleteTarget(null); setDeleteConfirmText(''); }}
        title="Delete user account?"
        subtitle={deleteTarget?.role === 'admin' ? 'This permanently removes an admin account.' : 'Confirm removing this account permanently.'}
        widthClass="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-[#FDA4AF] bg-[#FFE4E6]/65 p-3.5 text-xs text-[#881337]">
            <p className="font-bold text-sm text-[#9F1239]">{deleteTarget?.name}</p>
            <p className="mt-0.5">{deleteTarget?.email} · Role: <strong className="uppercase">{deleteTarget?.role}</strong></p>
          </div>
          {deleteTarget?.role === 'admin' && (
            <div>
              <label htmlFor="confirm-admin-del" className="block text-xs font-bold text-[#10283B] mb-1">
                Type <strong>DELETE</strong> to confirm removing this Admin account
              </label>
              <input
                id="confirm-admin-del"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="liquid-input w-full rounded-xl px-3 py-2 text-sm font-mono uppercase"
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setDeleteTarget(null); setDeleteConfirmText(''); }} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || (deleteTarget?.role === 'admin' && deleteConfirmText.trim().toUpperCase() !== 'DELETE')}
              onClick={confirmDelete}
              className="btn-civic rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-bold text-white hover:bg-[#9F1239] disabled:opacity-50"
            >
              {busy ? 'Deleting…' : 'Delete Account'}
            </button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
