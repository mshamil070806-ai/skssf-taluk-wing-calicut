import { useEffect, useState } from 'react';
import { UserPlus, Trash2, KeyRound, ToggleLeft, ToggleRight, ShieldCheck } from 'lucide-react';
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

export function AdminUsersPage() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [areas, setAreas] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'area',
    committeeMode: 'new', // 'existing' | 'new'
    areaId: '',
    newCommitteeName: '',
    newCommitteeNameMl: '',
    newCommitteeCode: '',
    newCommitteeType: 'Area Committee',
  });
  const [busy, setBusy] = useState(false);

  const load = () => {
    apiRequest('/api/admin/users')
      .then((res) => {
        const list = res.areas || [];
        setUsers(res.users || []);
        setAreas(list);
        setForm((prev) => ({
          ...prev,
          areaId: prev.areaId || list[0]?._id || '',
          committeeMode: list.length === 0 ? 'new' : prev.committeeMode,
        }));
      })
      .catch((err) => toast(err.message, 'error'));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const wantsNew = form.role !== 'admin' && form.committeeMode === 'new';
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
      toast(wantsNew ? 'Account & new Committee created!' : 'Account created!');
      setCreateOpen(false);
      setForm({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: 'area',
        committeeMode: areas.length ? 'existing' : 'new',
        areaId: areas[0]?._id || '',
        newCommitteeName: '',
        newCommitteeNameMl: '',
        newCommitteeCode: '',
        newCommitteeType: 'Area Committee',
      });
      load();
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
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleReassignArea = async (u, nextAreaId) => {
    try {
      await apiRequest(`/api/admin/users/${u._id}`, { method: 'PUT', body: { areaId: nextAreaId || null } });
      toast('Committee assignment updated.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleChangeRole = async (u, nextRole) => {
    try {
      await apiRequest(`/api/admin/users/${u._id}`, { method: 'PUT', body: { role: nextRole } });
      toast('Role updated.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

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
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Users & committee access"
      subtitle="Add Gmail/email accounts and create or assign each account's committee & role in one step"
      headerActions={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="liquid-btn-coral btn-civic inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add Email &amp; Committee
        </button>
      }
    >
      {/* Mobile User Cards */}
      <div className="space-y-3 md:hidden">
        {users.map((u) => {
          const protectedAcc = isProtectedUser(u);
          return (
            <div key={u._id} className="liquid-glass-strong specular-edge rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#0E2436] text-sm truncate flex items-center gap-1.5">
                    {u.name}
                    {protectedAcc && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E2436]/10 px-2 py-0.5 text-[9px] font-bold uppercase text-[#0E2436]">
                        <ShieldCheck className="h-3 w-3 text-[#0F766E]" aria-hidden="true" /> Protected
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#4B6478] truncate">{u.email}</p>
                </div>
                <button
                  type="button"
                  disabled={protectedAcc}
                  onClick={() => handleToggleActive(u)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold disabled:opacity-70 disabled:cursor-not-allowed ${
                    u.isActive ? 'bg-[#CCFBF1] text-[#0F5E59]' : 'bg-[#FFE4E6] text-[#9F1239]'
                  }`}
                >
                  {u.isActive ? 'Active' : 'Suspended'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label={`Role for ${u.name}`}
                  disabled={protectedAcc}
                  value={u.role}
                  onChange={(e) => handleChangeRole(u, e.target.value)}
                  className="liquid-input rounded-lg px-2 py-1.5 text-xs font-semibold disabled:opacity-60"
                >
                  <option value="admin">Taluk Admin</option>
                  <option value="area">Committee</option>
                  <option value="member">Member</option>
                </select>
                <select
                  aria-label={`Committee for ${u.name}`}
                  disabled={u.role === 'admin'}
                  value={u.areaId?._id || ''}
                  onChange={(e) => handleReassignArea(u, e.target.value)}
                  className="liquid-input rounded-lg px-2 py-1.5 text-xs disabled:opacity-60"
                >
                  <option value="">None (District)</option>
                  {areas.map((a) => (
                    <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#0E2436]/8">
                <span className="text-[10px] text-[#4B6478]">
                  {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never logged in'}
                </span>
                <div className="inline-flex items-center gap-2">
                  <button type="button" onClick={() => setResetTarget(u)} className="rounded-lg border border-[#0E2436]/12 bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E]">
                    Reset PW
                  </button>
                  {!protectedAcc && (
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(u); setDeleteConfirmText(''); }}
                      aria-label={`Delete ${u.email}`}
                      className="rounded-lg border border-[#FDA4AF] bg-[#FFE4E6]/60 p-1.5 text-[#BE123C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden md:block liquid-glass-strong specular-edge rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0E2436] text-white/92 font-semibold uppercase tracking-[0.06em]">
                <th className="py-3.5 pl-5 pr-3">Account</th>
                <th className="py-3.5 px-3">Role</th>
                <th className="py-3.5 px-3">Committee</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3">Last Login</th>
                <th className="py-3.5 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0E2436]/8">
              {users.map((u) => {
                const protectedAcc = isProtectedUser(u);
                return (
                <tr key={u._id} className="hover:bg-white/60">
                  <td className="py-3.5 pl-5 pr-3">
                    <p className="font-bold text-[#0E2436] text-sm flex items-center gap-1.5">
                      {u.name}
                      {protectedAcc && (
                        <span
                          title="Protected Admin account — cannot be deleted, demoted, or suspended"
                          className="inline-flex items-center gap-1 rounded-full bg-[#0E2436]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#0E2436]"
                        >
                          <ShieldCheck className="h-3 w-3 text-[#0F766E]" aria-hidden="true" /> Protected
                        </span>
                      )}
                    </p>
                    <p className="text-[#4B6478]">{u.email}</p>
                  </td>
                  <td className="py-3.5 px-3">
                    <select
                      aria-label={`Role for ${u.name}`}
                      disabled={protectedAcc}
                      value={u.role}
                      onChange={(e) => handleChangeRole(u, e.target.value)}
                      className="liquid-input rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="admin">Taluk Admin</option>
                      <option value="area">Committee Account</option>
                      <option value="member">Member</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-3">
                    <select
                      aria-label={`Committee for ${u.name}`}
                      disabled={u.role === 'admin'}
                      value={u.areaId?._id || ''}
                      onChange={(e) => handleReassignArea(u, e.target.value)}
                      className="liquid-input rounded-lg px-2 py-1 text-xs disabled:opacity-60"
                    >
                      <option value="">None (District)</option>
                      {areas.map((a) => (
                        <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3.5 px-3">
                    <button
                      type="button"
                      disabled={protectedAcc}
                      onClick={() => handleToggleActive(u)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold disabled:opacity-70 disabled:cursor-not-allowed ${
                        u.isActive ? 'bg-[#CCFBF1] text-[#0F5E59]' : 'bg-[#FFE4E6] text-[#9F1239]'
                      }`}
                    >
                      {u.isActive ? <ToggleRight className="h-3.5 w-3.5" aria-hidden="true" /> : <ToggleLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                      {u.isActive ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                  <td className="py-3.5 px-3 text-[#4B6478] whitespace-nowrap">
                    {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}
                  </td>
                  <td className="py-3.5 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => setResetTarget(u)} aria-label={`Reset password for ${u.email}`} className="rounded-lg border border-[#0E2436]/12 bg-white/75 p-1.5 text-[#0F766E] hover:border-[#0D9488]">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {protectedAcc ? (
                        <span
                          title="Protected Admin account cannot be deleted"
                          className="rounded-lg border border-[#CFE3E0] bg-[#ECF5F4] p-1.5 text-[#0F766E] opacity-70 cursor-not-allowed"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setDeleteTarget(u); setDeleteConfirmText(''); }}
                          aria-label={`Delete ${u.email}`}
                          className="rounded-lg border border-[#0E2436]/12 bg-white/75 p-1.5 text-[#4B6478] hover:text-[#BE123C] hover:border-[#FDA4AF]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Gmail Account + Inline Committee Assignment/Creation */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Gmail / Email Account & Committee"
        subtitle="Decide which committee this account belongs to and its role"
        widthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Full Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Phone</label>
              <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Gmail / Email Address *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@gmail.com…" className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Password *</label>
              <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min 6 chars…" className="liquid-input w-full rounded-xl px-3 py-2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#10283B] mb-1">Account Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2">
              <option value="area">Committee Account</option>
              <option value="admin">Taluk Admin</option>
            </select>
          </div>

          {form.role !== 'admin' && (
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
                <select value={form.areaId} onChange={(e) => setForm({ ...form, areaId: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-semibold">
                  {areas.map((a) => (
                    <option key={a._id} value={a._id}>{a.name} ({a.code})</option>
                  ))}
                </select>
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
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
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
        subtitle={deleteTarget?.role === 'admin' ? 'Warning: this removes an Admin account.' : 'Confirm removing this account permanently.'}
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
