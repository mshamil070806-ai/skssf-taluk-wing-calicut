import { useEffect, useState } from 'react';
import { Download, X, Share } from 'lucide-react';
import { useLang } from '../../context/LangContext';

const DISMISS_KEY = 'ac_pwa_install_dismissed';

export function PwaInstallBanner() {
  const { lang } = useLang();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) return undefined;

    const ua = window.navigator.userAgent || '';
    const isIos = /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
    if (isIos) {
      setShowIosHint(true);
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      // ignore
    }
    setDeferredPrompt(null);
    dismiss();
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div className="md:hidden no-print fixed bottom-[82px] left-3 right-3 z-30">
      <div className="mx-auto max-w-md rounded-2xl bg-[#0E2436]/95 text-white backdrop-blur-xl border border-[#5EEAD4]/35 px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-2.5">
          <img
            src="/icons/icon-192.png"
            alt=""
            className="h-9 w-9 rounded-xl bg-white p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className={`text-xs font-bold leading-tight truncate ${lang === 'ml' ? 'font-ml' : ''}`}>
              {lang === 'ml' ? 'ഫോണിൽ ആപ്പ് ആയി ഇൻസ്റ്റാൾ ചെയ്യാം' : 'Install as Phone App'}
            </p>
            <p className="text-[10px] text-white/75 truncate flex items-center gap-1 mt-0.5">
              {deferredPrompt ? (
                lang === 'ml' ? 'വേഗത്തിലുള്ള ആക്സസ് ഹോം സ്ക്രീനിൽ' : 'Quick access from your home screen'
              ) : (
                <>
                  <Share className="h-3 w-3 text-[#5EEAD4]" aria-hidden="true" />
                  {lang === 'ml' ? 'Share → Add to Home Screen' : 'Tap Share → Add to Home Screen'}
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={install}
              className="liquid-btn-coral inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              {lang === 'ml' ? 'ഇൻസ്റ്റാൾ' : 'Install'}
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install banner"
            className="rounded-lg p-1 text-white/65 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
