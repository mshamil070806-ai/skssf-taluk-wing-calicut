import { useEffect, useState } from 'react';
import { Plus, Edit3, Upload, Trash2, ImagePlus, Building2 } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { AreaCrest } from '../../components/ui/AreaCrest';
import { Modal } from '../../components/ui/Modal';
import { apiRequest, assetUrl } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

const COMMITTEE_TYPES = [
  'Area Committee',
  'Sector Committee',
  'Unit Committee',
  'Ward Committee',
  'Special Wing',
];

const BLANK_AREA = {
  name: '',
  nameMl: '',
  code: '',
  committeeType: 'Area Committee',
  tagline: '',
  headquarters: '',
  coordinatorName: '',
  coordinatorEmail: '',
  coordinatorPhone: '',
  logoColor: '#0E2436',
  logoAccent: '#0D9488',
  annualTargets: { activities: 24, participants: 1800, targetScore: 85 },
  members: [{ name: '', role: 'Area Coordinator', phone: '' }],
  loginPassword: '',
};

export function AdminAreasPage() {
  const { toast } = useToast();
  const [areas, setAreas] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [form, setForm] = useState(BLANK_AREA);
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiRequest('/api/admin/areas')
      .then((res) => setAreas(res.areas || []))
      .catch((err) => toast(err.message, 'error'));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(BLANK_AREA);
    setModalOpen(true);
  };

  const openEdit = (area) => {
    setEditingId(area._id);
    setForm({
      name: area.name || '',
      nameMl: area.nameMl || '',
      code: area.code || '',
      committeeType: area.committeeType || 'Area Committee',
      tagline: area.tagline || '',
      headquarters: area.headquarters || '',
      coordinatorName: area.coordinatorName || '',
      coordinatorEmail: area.coordinatorEmail || '',
      coordinatorPhone: area.coordinatorPhone || '',
      logoColor: area.logoColor || '#0E2436',
      logoAccent: area.logoAccent || '#0D9488',
      annualTargets: area.annualTargets || { activities: 24, participants: 1800, targetScore: 85 },
      members: area.members?.length ? area.members : [{ name: '', role: '', phone: '' }],
      loginPassword: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        members: form.members.filter((m) => m.name.trim() && m.role.trim()),
        loginPassword: form.loginPassword.trim() ? form.loginPassword.trim() : undefined,
      };
      if (editingId) {
        await apiRequest(`/api/admin/areas/${editingId}`, { method: 'PUT', body: payload });
        toast('Committee updated.');
      } else {
        await apiRequest('/api/admin/areas', { method: 'POST', body: payload });
        toast('Committee added!');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await apiRequest(`/api/admin/areas/${pendingDelete._id}`, { method: 'DELETE' });
      toast(`Deleted ${pendingDelete.name}.`);
      setPendingDelete(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleLogoUpload = async (areaId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    try {
      await apiRequest(`/api/admin/areas/${areaId}/logo`, { method: 'POST', body: fd });
      toast('Committee logo updated.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleCoverUpload = async (areaId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('cover', file);
    try {
      await apiRequest(`/api/admin/areas/${areaId}/cover`, { method: 'POST', body: fd });
      toast('Committee photo updated.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <AdminShell
      title="Committee management"
      subtitle="Add committees, set committee type, upload logos & photos, and manage logins"
      headerActions={
        <button
          type="button"
          onClick={openCreate}
          className="liquid-btn-coral btn-civic inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Committee
        </button>
      }
    >
      {areas.length === 0 ? (
        <div className="liquid-glass-strong specular-edge rounded-3xl p-12 text-center max-w-xl mx-auto">
          <Building2 className="h-12 w-12 text-[#0D9488] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#0E2436]">No committees yet</h2>
          <p className="mt-2 text-sm text-[#4B6478]">
            Create your first Area Committee with its logo, photo, coordinator email, and login password. The live count across the website updates automatically.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-6 liquid-btn-coral btn-civic inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add First Committee
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {areas.map((area) => (
            <article key={area._id} className="liquid-glass-strong specular-edge rounded-2xl overflow-hidden flex flex-col">
              {/* Committee Cover Photo */}
              <div className="relative h-40 bg-gradient-to-br from-[#0E2436] via-[#134054] to-[#0D9488] overflow-hidden">
                {area.coverImageUrl ? (
                  <img src={assetUrl(area.coverImageUrl)} alt={`${area.name} photo`} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-white/60 text-xs font-medium">
                    No committee photo uploaded yet
                  </div>
                )}
                <label className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0E2436]/80 backdrop-blur-md border border-white/25 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer hover:bg-[#0D9488] transition-colors">
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  {area.coverImageUrl ? 'Change Photo' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    onChange={(e) => {
                      handleCoverUpload(area._id, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <span className="absolute left-3 top-3 rounded-full bg-[#0E2436]/80 backdrop-blur-md border border-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#5EEAD4]">
                  {area.committeeType || 'Area Committee'}
                </span>
              </div>

              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <AreaCrest
                      code={area.code}
                      logoUrl={area.logoUrl}
                      rank={area.currentRank}
                      size={52}
                    />
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-semibold text-[#0E2436] truncate">
                        {area.name}
                      </h2>
                      {area.nameMl && <p className="font-ml text-xs text-[#4B6478] truncate">{area.nameMl}</p>}
                      <p className="text-xs text-[#0F766E] font-semibold mt-0.5 tabular-nums">
                        {area.currentRank ? `Rank #${area.currentRank}` : 'Unranked'} ·{' '}
                        {area.hasScore
                          ? `${formatNumber(area.currentScore, 1)} / 100`
                          : area.currentRank
                            ? 'Ranked'
                            : 'Score not set'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(area)}
                      className="rounded-lg border border-[#CFE3E0] bg-white/75 p-2 text-[#0E2436] hover:border-[#0D9488]"
                      aria-label={`Edit ${area.name}`}
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(area)}
                      className="rounded-lg border border-[#CFE3E0] bg-white/75 p-2 text-[#4B6478] hover:text-[#BE123C] hover:border-[#FDA4AF]"
                      aria-label={`Delete ${area.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs border-t border-[#0E2436]/10 pt-4">
                  <div>
                    <span className="text-[#4B6478] block">Coordinator</span>
                    <strong className="text-[#0E2436]">{area.coordinatorName}</strong>
                    <span className="block text-[#4B6478] truncate">{area.coordinatorEmail}</span>
                  </div>
                  <div>
                    <span className="text-[#4B6478] block">Targets</span>
                    <span className="font-semibold text-[#10283B] tabular-nums">
                      {area.annualTargets?.activities} reports · {formatNumber(area.annualTargets?.participants)} reach
                    </span>
                    <span className="block text-[#4B6478] tabular-nums">
                      Goal: {area.annualTargets?.targetScore} pts avg
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#0E2436]/10 pt-3 text-xs">
                  <span className="text-[#4B6478]">
                    {area.members?.length || 0} members · {area.approvedReports} approved
                  </span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#0F766E] hover:text-[#D94635]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {area.logoUrl ? 'Change Logo' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => {
                        handleLogoUpload(area._id, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit ${form.name}` : 'Add New Committee'}
        subtitle="Set committee name, type, coordinator login, members, and targets"
        widthClass="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Committee Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Malayalam Name</label>
              <input value={form.nameMl} onChange={(e) => setForm({ ...form, nameMl: e.target.value })} className="font-ml liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Code (e.g., NZC) *</label>
              <input required maxLength={6} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Committee Type</label>
              <select value={form.committeeType} onChange={(e) => setForm({ ...form, committeeType: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm">
                {COMMITTEE_TYPES.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Coordinator Name *</label>
              <input required value={form.coordinatorName} onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Coordinator Gmail / Email *</label>
              <input type="email" required value={form.coordinatorEmail} onChange={(e) => setForm({ ...form, coordinatorEmail: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Phone</label>
              <input value={form.coordinatorPhone} onChange={(e) => setForm({ ...form, coordinatorPhone: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">
                {editingId ? 'Reset Login Password (optional)' : 'Initial Login Password (optional)'}
              </label>
              <input type="password" minLength={6} value={form.loginPassword} onChange={(e) => setForm({ ...form, loginPassword: e.target.value })} placeholder="Min 6 chars…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#10283B] mb-1">Short Description / Tagline</label>
              <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="Brief overview of this committee…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#0E2436]/10 pt-4">
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Target Activities</label>
              <input type="number" value={form.annualTargets.activities} onChange={(e) => setForm({ ...form, annualTargets: { ...form.annualTargets, activities: Number(e.target.value) } })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Target Participants</label>
              <input type="number" value={form.annualTargets.participants} onChange={(e) => setForm({ ...form, annualTargets: { ...form.annualTargets, participants: Number(e.target.value) } })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Target Score / 100</label>
              <input type="number" min={1} max={100} value={form.annualTargets.targetScore} onChange={(e) => setForm({ ...form, annualTargets: { ...form.annualTargets, targetScore: Number(e.target.value) } })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm tabular-nums" />
            </div>
          </div>

          <div className="border-t border-[#0E2436]/10 pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#10283B]">Committee Members</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, members: [...form.members, { name: '', role: '', phone: '' }] })}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                + Add member
              </button>
            </div>
            <div className="space-y-2">
              {form.members.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl bg-white/50 p-2 sm:bg-transparent sm:p-0">
                  <input placeholder="Name…" value={m.name} onChange={(e) => { const next = [...form.members]; next[idx] = { ...m, name: e.target.value }; setForm({ ...form, members: next }); }} className="sm:col-span-4 liquid-input rounded-lg px-2.5 py-1.5 text-xs" />
                  <input placeholder="Role…" value={m.role} onChange={(e) => { const next = [...form.members]; next[idx] = { ...m, role: e.target.value }; setForm({ ...form, members: next }); }} className="sm:col-span-4 liquid-input rounded-lg px-2.5 py-1.5 text-xs" />
                  <input placeholder="Phone…" value={m.phone || ''} onChange={(e) => { const next = [...form.members]; next[idx] = { ...m, phone: e.target.value }; setForm({ ...form, members: next }); }} className="sm:col-span-3 liquid-input rounded-lg px-2.5 py-1.5 text-xs" />
                  <button type="button" aria-label="Remove member" onClick={() => setForm({ ...form, members: form.members.filter((_, i) => i !== idx) })} className="sm:col-span-1 text-[#4B6478] hover:text-[#BE123C] justify-self-end sm:justify-self-center">
                    <Trash2 className="h-4 w-4 mx-auto" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#0E2436]/10 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="liquid-btn-coral rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Committee'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Delete committee?" subtitle="This also removes reports and scores linked to this committee." widthClass="max-w-md">
        <p className="text-sm text-[#2E495C]">Confirm deleting <strong>{pendingDelete?.name}</strong>.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setPendingDelete(null)} className="rounded-xl border border-[#CFE3E0] px-4 py-2 text-xs font-semibold text-[#4B6478]">Cancel</button>
          <button type="button" onClick={handleDelete} className="btn-civic rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-bold text-white hover:bg-[#9F1239]">Delete Committee</button>
        </div>
      </Modal>
    </AdminShell>
  );
}
