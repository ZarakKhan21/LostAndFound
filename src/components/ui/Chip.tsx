import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export function Chip({ selected, onClick, children, icon, disabled }: { selected?: boolean; onClick?: () => void; children: ReactNode; icon?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={selected}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 t-label whitespace-nowrap transition-colors
        ${selected ? 'bg-pine text-white' : disabled ? 'bg-muted text-ink-4' : 'bg-surface text-ink-2 border border-line-strong hover:bg-subtle'}`}>
      {selected ? <Check className="size-4" aria-hidden /> : icon}
      {children}
    </button>
  );
}
export function FilterTag({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-pine-tint pl-3 pr-2 t-label-s text-pine hover:bg-pine-soft">
      {children}<X className="size-3.5" aria-hidden /><span className="sr-only">Remove filter</span>
    </button>
  );
}
