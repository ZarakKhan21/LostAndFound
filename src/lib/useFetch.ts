import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';

/** Small data hook with loading / error / reload. Shows loading for ≥250ms to avoid flicker. */
export function useFetch<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);
  const load = useCallback(async (quiet = false) => {
    if (!path) return;
    const id = ++seq.current;
    if (!quiet) setLoading(true);
    setError(null);
    const started = Date.now();
    try {
      const r = await api<T>(path);
      if (!quiet) { const wait = 250 - (Date.now() - started); if (wait > 0) await new Promise((res) => setTimeout(res, wait)); }
      if (id === seq.current) setData(r);
    } catch (e) {
      if (id === seq.current) setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Something went wrong.'));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}
