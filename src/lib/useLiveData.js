import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from './api';

// Keep the last successful response visible during a refresh. Never mix two filters.
export function useLiveData(path, interval = 30000) {
  const [result, setResult] = useState({});
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let busy = false;
    const load = async () => {
      if (busy || controller.signal.aborted) return;
      busy = true;
      try {
        const data = await apiRequest(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ path, data });
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult(old => ({ path, data: old.path === path ? old.data : null, error: err.message }));
        }
      } finally {
        busy = false;
      }
    };
    const whenVisible = () => { if (!document.hidden) load(); };
    load();
    const timer = interval && setInterval(whenVisible, interval);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [path, version, interval]);

  return result.path === path ? { ...result, refresh } : { refresh };
}
