import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, LoaderCircle } from 'lucide-react';

type Tone = 'success' | 'error' | 'info' | 'warning';
const tone: Record<Tone, { bg: string; fg: string; Icon: typeof Info }> = {
  success: { bg: 'bg-success-bg', fg: 'text-success', Icon: CheckCircle2 },
  error: { bg: 'bg-danger-bg', fg: 'text-danger', Icon: AlertTriangle },
  info: { bg: 'bg-info-bg', fg: 'text-info', Icon: Info },
  warning: { bg: 'bg-warning-bg', fg: 'text-warning', Icon: AlertTriangle },
};

export function Alert({ type, title, children, className = '' }: { type: Tone; title: string; children?: ReactNode; className?: string }) {
  const t = tone[type];
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-[12px] p-3.5 ${t.bg} ${className}`}>
      <t.Icon className={`mt-0.5 size-5 shrink-0 ${t.fg}`} aria-hidden />
      <div className="min-w-0"><p className={`t-title ${t.fg}`}>{title}</p>{children && <div className="t-body-s text-ink-2">{children}</div>}</div>
    </div>
  );
}

type ToastItem = { id: number; type: Tone; title: string; body?: string };
const ToastCtx = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { ...t, id }]);
    window.setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-end gap-2 md:inset-x-auto md:right-8 md:top-24">
        {items.map((t) => { const s = tone[t.type]; return (
          <div key={t.id} className="animate-toast pointer-events-auto flex w-full max-w-[380px] items-start gap-3 rounded-[14px] border border-line bg-surface p-3.5 shadow-lg">
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${s.bg}`}><s.Icon className={`size-5 ${s.fg}`} aria-hidden /></span>
            <div className="min-w-0 flex-1"><p className="t-title">{t.title}</p>{t.body && <p className="t-body-s text-ink-2">{t.body}</p>}</div>
            <button type="button" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))} className="rounded-md p-1 text-ink-3 hover:bg-subtle" aria-label="Dismiss"><X className="size-4" /></button>
          </div>); })}
      </div>
    </ToastCtx.Provider>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[420px] flex-col items-center gap-3 px-6 py-8 text-center">
      <span className="mb-1 flex size-[72px] items-center justify-center rounded-full bg-pine-tint text-pine" aria-hidden>{icon}</span>
      <h2 className="t-h3">{title}</h2>
      <p className="text-ink-2">{body}</p>
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <p role="status" className="flex items-center gap-3 t-h3 text-ink-2"><LoaderCircle className="size-6 animate-spin text-pine" aria-hidden />{label}</p>;
}

export function Dialog({ open, onClose, title, children, labelledBy, size = 'md' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; labelledBy?: string; size?: 'md' | 'lg' }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    last.current = document.activeElement;
    const el = ref.current!;
    const focusables = () => Array.from(el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.hasAttribute('disabled'));
    (focusables()[0] ?? el).focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if (e.key === 'Tab') { const f = focusables(); if (!f.length) return; const first = f[0]!, lastEl = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); } else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); } }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; (last.current as HTMLElement | null)?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-inverse/55" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={labelledBy ? undefined : title} aria-labelledby={labelledBy} tabIndex={-1}
        className={`animate-toast relative max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] bg-surface p-6 pb-8 shadow-lg md:rounded-[24px] md:p-7 ${size === 'lg' ? 'md:max-w-[560px]' : 'md:max-w-[480px]'}`}>
        <div className="mx-auto -mt-2 mb-4 h-1.5 w-10 rounded-full bg-line-strong md:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}
