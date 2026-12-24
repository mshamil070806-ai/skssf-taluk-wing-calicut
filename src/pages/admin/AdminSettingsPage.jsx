import { useEffect, useState } from 'react';
import { Award, Save, Upload } from 'lucide-react';
import { AdminShell } from './AdminShell';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useSiteConfig } from '../../context/SiteConfigContext';

export function AdminSettingsPage() {
  const { toast } = useToast();
  const { refreshSiteConfig } = useSiteConfig();
  const [config, setConfig] = useState(null);
  const [areas, setAreas] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    apiRequest('/api/admin/settings')
      .then((res) => {
        setConfig({
          ...res.config,
          excellenceAward: {
            areaId: res.config.excellenceAward?.areaId?._id || res.config.excellenceAward?.areaId || '',
            title: res.config.excellenceAward?.title || 'District Area Excellence Award',
            period: res.config.excellenceAward?.period || '2026 Q4 Cycle',
            citation: res.config.excellenceAward?.citation || '',
          },
        });
        setAreas(res.areas || []);
      })
      .catch((err) => toast(err.message, 'error'));
  }, [toast]);

  const criteriaSum = (config?.criteria || []).reduce((sum, c) => sum + Number(c.maxPoints || 0), 0);
  const weightSum = (config?.quarterlyWeights || []).reduce((sum, w) => sum + Number(w || 0), 0);

  const handleSiteLogoUpload = async (file) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      const res = await apiRequest('/api/admin/settings/logo', { method: 'POST', body: fd });
      setConfig((prev) => ({ ...prev, siteLogoUrl: res.siteLogoUrl }));
      await refreshSiteConfig();
      toast('Website logo updated everywhere!');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...config,
        excellenceAward: {
          ...config.excellenceAward,
          areaId: config.excellenceAward?.areaId || null,
        },
      };
      const res = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: payload,
      });
      setConfig({
        ...res.config,
        excellenceAward: {
          areaId: res.config.excellenceAward?.areaId?._id || res.config.excellenceAward?.areaId || '',
          title: res.config.excellenceAward?.title || '',
          period: res.config.excellenceAward?.period || '',
          citation: res.config.excellenceAward?.citation || '',
        },
      });
      await refreshSiteConfig();
      toast('Evaluation rules and award settings saved.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Evaluation & award settings"
      subtitle="Configure the 100-point rubric, monthly vs weighted annual calculation, and Excellence Award winner"
    >
      {config && (
        <form onSubmit={handleSave} className="max-w-4xl space-y-6">
          {/* Official Website Logo */}
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6 flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <BrandLogo size={68} src={config.siteLogoUrl} />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0E2436]">Official Website Logo</h2>
                <p className="text-xs text-[#4B6478] mt-0.5">
                  Updates the logo across Navbar, Hero blurred background, Footer, Login, Sidebar, and browser tab.
                </p>
              </div>
            </div>
            <label className="liquid-btn-coral btn-civic inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer">
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploadingLogo ? 'Uploading…' : 'Change Website Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  handleSiteLogoUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {/* Cycle & Annual Calc */}
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#0E2436]">Cycle &amp; annual scoring formula</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#10283B] mb-1">Active Cycle Month</label>
                <input type="month" value={config.currentCycleMonth} onChange={(e) => setConfig({ ...config, currentCycleMonth: e.target.value })} className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#10283B] mb-1">Submission Deadline Day</label>
                <input type="number" min={1} max={31} value={config.submissionDeadlineDay} onChange={(e) => setConfig({ ...config, submissionDeadlineDay: Number(e.target.value) })} className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#10283B] mb-1">Annual Score Model</label>
                <select value={config.annualCalcMode} onChange={(e) => setConfig({ ...config, annualCalcMode: e.target.value })} className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm">
                  <option value="monthly_average">Monthly Average (100/month)</option>
                  <option value="weighted_quarterly">Weighted Quarterly</option>
                </select>
              </div>
            </div>

            {config.annualCalcMode === 'weighted_quarterly' && (
              <div>
                <p className="text-xs font-bold text-[#10283B] mb-2">
                  Quarterly Weights % (Sum: <span className={weightSum === 100 ? 'text-[#0F766E]' : 'text-[#BE123C]'}>{weightSum}%</span>)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {['Q1', 'Q2', 'Q3', 'Q4'].map((q, i) => (
                    <div key={q}>
                      <label className="text-[11px] text-[#4B6478]">{q} Weight %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={config.quarterlyWeights[i]}
                        onChange={(e) => {
                          const next = [...config.quarterlyWeights];
                          next[i] = Number(e.target.value);
                          setConfig({ ...config, quarterlyWeights: next });
                        }}
                        className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 100-Point Rubric */}
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0E2436]">Evaluation Criteria (must sum to 100)</h2>
              <span className={`font-display text-xl font-semibold tabular-nums ${criteriaSum === 100 ? 'text-[#0F766E]' : 'text-[#BE123C]'}`}>
                Total: {criteriaSum} / 100
              </span>
            </div>
            <div className="divide-y divide-[#CFE3E0]">
              {config.criteria.map((c, idx) => (
                <div key={c.key} className="py-3 grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-9">
                    <p className="text-sm font-bold text-[#0E2436]">{c.label}</p>
                    <p className="font-ml text-xs text-[#4B6478]">{c.labelMl}</p>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={c.maxPoints}
                      onChange={(e) => {
                        const next = [...config.criteria];
                        next[idx] = { ...c, maxPoints: Number(e.target.value) };
                        setConfig({ ...config, criteria: next });
                      }}
                      className="w-full rounded-lg border border-[#CFE3E0] px-3 py-1.5 text-sm font-bold text-right tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Excellence Award */}
          <div className="liquid-glass-strong specular-edge rounded-2xl p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#0E2436]">
              <Award className="h-5 w-5 text-[#0D9488]" aria-hidden="true" />
              Area Excellence Award Spotlight
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#10283B] mb-1">Honoured Area Committee</label>
                <select
                  value={config.excellenceAward.areaId}
                  onChange={(e) => setConfig({ ...config, excellenceAward: { ...config.excellenceAward, areaId: e.target.value } })}
                  className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm"
                >
                  <option value="">Select Area…</option>
                  {areas.map((a) => (
                    <option key={a._id} value={a._id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#10283B] mb-1">Award Cycle / Period</label>
                <input
                  value={config.excellenceAward.period}
                  onChange={(e) => setConfig({ ...config, excellenceAward: { ...config.excellenceAward, period: e.target.value } })}
                  className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#10283B] mb-1">Citation</label>
              <textarea
                rows={3}
                value={config.excellenceAward.citation}
                onChange={(e) => setConfig({ ...config, excellenceAward: { ...config.excellenceAward, citation: e.target.value } })}
                className="w-full rounded-lg border border-[#CFE3E0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || criteriaSum !== 100 || (config.annualCalcMode === 'weighted_quarterly' && weightSum !== 100)}
              className="btn-civic inline-flex items-center gap-2 rounded-lg bg-[#0E2436] px-6 py-3 text-sm font-bold text-white hover:bg-[#134054] disabled:opacity-50"
            >
              <Save className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
              {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </AdminShell>
  );
}
