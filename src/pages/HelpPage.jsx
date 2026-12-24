import { useEffect, useState } from 'react';
import { ChevronDown, HelpCircle, Send, CheckCircle2, FileText, Award, Users, ShieldCheck } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { Footer } from '../components/ui/Footer';
import { GlassCard } from '../components/motion/GlassCard';
import { apiRequest } from '../lib/api';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';

const FAQS = [
  {
    q: 'How do I create a Committee account?',
    qMl: 'കമ്മിറ്റി അക്കൗണ്ട് എങ്ങനെ തുടങ്ങാം?',
    a: 'Click Login → Create Committee, enter your Committee Name, your name, email, and password. Your committee is created immediately and you enter your Committee Portal.',
  },
  {
    q: 'How do committees add projects and reports with photos or videos?',
    qMl: 'ഫോട്ടോയും വീഡിയോയും സഹിതം പ്രോജക്റ്റുകളും റിപ്പോർട്ടുകളും എങ്ങനെ ആഡ് ചെയ്യാം?',
    a: 'Open Add Project / Report in your Committee Portal, enter title, date, and description, attach photos (JPG/PNG/WebP), videos (MP4/WebM/MOV), or PDFs (up to 50 MB each), and click Submit.',
  },
  {
    q: 'How are marks awarded and how does the Rank Board work?',
    qMl: 'മാർക്ക് നൽകുന്നതും റാങ്ക് ബോർഡും എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്?',
    a: 'Every submitted project appears in the Admin Panel. Admin reviews photos/videos and clicks OK with a mark (or Reject). Marks add directly to the committee total, and the highest total marks automatically ranks #1 on the Home page and Ranking tab.',
  },
  {
    q: 'Where can I see all committees and vote on works?',
    qMl: 'എല്ലാ കമ്മിറ്റികളും വർക്കുകൾക്ക് വോട്ട് ചെയ്യാനുള്ള പേജും എവിടെയാണ്?',
    a: 'Open Committees (/areas) to view every registered committee, Ranking (/leaderboard) to see the full Rank Board with PDF/Excel export, and Works (/works) to watch/read approved projects and cast your vote.',
  },
  {
    q: 'What if I forget my password?',
    qMl: 'പാസ്‌വേഡ് മറന്നുപോയാൽ എന്തുചെയ്യണം?',
    a: 'Use Forgot password on the Login page to generate a 30-minute reset link, or ask Admin to reset your password from Users & Access.',
  },
];

export function HelpPage() {
  const { lang } = useLang();
  const { toast } = useToast();
  const [openIdx, setOpenIdx] = useState(0);
  const [areas, setAreas] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', areaName: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    apiRequest('/api/public/areas')
      .then((res) => setAreas(res.areas || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiRequest('/api/public/help-requests', {
        method: 'POST',
        body: form,
      });
      setSent(true);
      toast('Help request sent to the District Admin.');
      setForm({ name: '', email: '', phone: '', areaName: '', subject: '', message: '' });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col liquid-ambient-light">
      <Navbar />
      <main id="main-content" className="flex-1 pt-[104px] pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="border-b border-[#0E2436]/10 pb-8">
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0E2436]">
              {lang === 'ml' ? 'സഹായ കേന്ദ്രം' : 'Help & Support Center'}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#4B6478] max-w-2xl">
              {lang === 'ml'
                ? 'കമ്മിറ്റി അക്കൗണ്ട് ക്രിയേറ്റ് ചെയ്യൽ, ഫോട്ടോ/വീഡിയോ റിപ്പോർട്ട് സമർപ്പണം, മാർക്കും റാങ്കിംഗും എന്നിവയെക്കുറിച്ചുള്ള സഹായം.'
                : 'Guides for creating a committee account, uploading photo/video projects, tracking marks & live rankings, and contacting Admin.'}
            </p>
          </div>

          {/* Quick Role Guides */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Users, title: '1. Create Committee', desc: 'Register with your committee name and email — one simple step.' },
              { icon: FileText, title: '2. Add Project / Report', desc: 'Upload photos, videos, or PDFs directly from your portal.' },
              { icon: Award, title: '3. Approve & Give Mark', desc: 'Admin reviews and clicks OK with a mark (or Reject).' },
              { icon: ShieldCheck, title: '4. Live Rank Board', desc: 'Highest total marks automatically ranks #1 on the Home page.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <GlassCard key={item.title} className="rounded-2xl p-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E2436] text-[#5EEAD4]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-lg font-semibold text-[#0E2436]">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4B6478]">{item.desc}</p>
                </GlassCard>
              );
            })}
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* FAQs */}
            <div className="lg:col-span-7 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-[#0E2436] mb-4">
                <HelpCircle className="h-5 w-5 text-[#0D9488]" aria-hidden="true" />
                Frequently Asked Questions
              </h2>
              {FAQS.map((item, idx) => {
                const open = openIdx === idx;
                return (
                  <GlassCard key={item.q} className="rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenIdx(open ? -1 : idx)}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0E2436]">{lang === 'ml' ? item.qMl : item.q}</p>
                        {lang !== 'ml' && <p className="font-ml text-xs text-[#4B6478] mt-0.5">{item.qMl}</p>}
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#0F766E] transition-transform ${open ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-sm leading-relaxed text-[#2E495C] border-t border-[#0E2436]/8 pt-3">
                        {item.a}
                      </div>
                    )}
                  </GlassCard>
                );
              })}
            </div>

            {/* Contact District Admin Form */}
            <GlassCard className="lg:col-span-5 rounded-3xl p-6 sm:p-7">
              <h2 className="font-display text-xl font-semibold text-[#0E2436]">
                Send a Help Request to Admin
              </h2>
              <p className="mt-1 text-xs text-[#4B6478]">
                Need login help, a new Area Committee added, or report correction assistance? Message the District Admin directly.
              </p>

              {sent ? (
                <div className="mt-6 rounded-2xl border border-[#5EEAD4] bg-[#CCFBF1]/60 p-5 text-center space-y-3">
                  <CheckCircle2 className="h-9 w-9 text-[#0F766E] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-bold text-[#0F5E59]">Message delivered to District Admin!</p>
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="text-xs font-semibold text-[#0E2436] underline"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="help-name" className="block text-xs font-bold text-[#10283B] mb-1">Your Name *</label>
                      <input id="help-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label htmlFor="help-phone" className="block text-xs font-bold text-[#10283B] mb-1">Phone</label>
                      <input id="help-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="help-email" className="block text-xs font-bold text-[#10283B] mb-1">Email *</label>
                    <input id="help-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="help-area" className="block text-xs font-bold text-[#10283B] mb-1">Area Committee (if applicable)</label>
                    <select id="help-area" value={form.areaName} onChange={(e) => setForm({ ...form, areaName: e.target.value })} className="liquid-input w-full rounded-xl px-3 py-2 text-sm">
                      <option value="">General / Not listed</option>
                      {areas.map((a) => (
                        <option key={a._id} value={a.name}>{a.name} ({a.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="help-subject" className="block text-xs font-bold text-[#10283B] mb-1">Subject *</label>
                    <input id="help-subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g., Add new area / Login issue…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="help-msg" className="block text-xs font-bold text-[#10283B] mb-1">Message *</label>
                    <textarea id="help-msg" required rows={4} minLength={8} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Describe how the District Admin can help…" className="liquid-input w-full rounded-xl px-3 py-2 text-sm" />
                  </div>
                  <button
                    type="submit"
                    disabled={sending}
                    className="liquid-btn-coral btn-civic w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {sending ? 'Sending…' : 'Send Help Request'}
                  </button>
                </form>
              )}
            </GlassCard>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
