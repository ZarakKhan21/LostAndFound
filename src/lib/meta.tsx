import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Meta } from './types';

const Ctx = createContext<Meta | null>(null);
export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => {
    let alive = true;
    const load = (n = 0) => api<Meta>('/api/meta').then((m) => alive && setMeta(m)).catch(() => alive && n < 5 && window.setTimeout(() => load(n + 1), 1500 * (n + 1)));
    load();
    return () => { alive = false; };
  }, []);
  return <Ctx.Provider value={meta}>{children}</Ctx.Provider>;
}
export const useMeta = () => useContext(Ctx);
