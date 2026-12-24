import { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message, type = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => remove(id), 4200);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-24 md:bottom-5 right-4 md:right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((item) => {
            const Icon =
              item.type === 'error' ? AlertCircle : item.type === 'info' ? Info : CheckCircle2;
            const ring =
              item.type === 'error'
                ? 'border-[#BE123C]/30 bg-[#FFF5F7] text-[#881337]'
                : item.type === 'info'
                  ? 'border-[#0D9488]/40 bg-[#F0FDFA] text-[#0E2436]'
                  : 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F5E59]';
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.97 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg ${ring}`}
              >
                <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm font-medium leading-snug flex-1">{item.message}</p>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label="Dismiss notification"
                  className="shrink-0 opacity-60 hover:opacity-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
