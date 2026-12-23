import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';

type Common = { label: string; helper?: ReactNode; error?: string; icon?: ReactNode; trailing?: ReactNode; className?: string };

function Shell({ id, label, helper, error, children, className = '' }: Common & { id: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="t-label text-ink-2">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="flex items-center gap-1.5 t-body-s text-danger"><AlertTriangle className="size-4 shrink-0" aria-hidden />{error}</p>
      ) : helper ? <p id={`${id}-msg`} className="t-body-s text-ink-3">{helper}</p> : null}
    </div>
  );
}
const fieldBox = (error?: string, disabled?: boolean) =>
  `flex items-center gap-2.5 rounded-[12px] border px-3.5 transition-shadow ${disabled ? 'bg-muted border-transparent text-ink-4' : 'bg-surface'} ${error ? 'border-danger border-2' : 'border-line-strong focus-within:border-pine-600 focus-within:border-2'}`;

export function TextField({ label, helper, error, icon, trailing, className, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} helper={helper} error={error} className={className}>
      <div className={`${fieldBox(error, rest.disabled)} h-12`}>
        {icon && <span className="text-ink-3 shrink-0" aria-hidden>{icon}</span>}
        <input id={id} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${id}-msg` : undefined}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 text-[16px]" {...rest} />
        {trailing}
      </div>
    </Shell>
  );
}

export function TextArea({ label, helper, error, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} helper={helper} error={error} className={className}>
      <div className={`${fieldBox(error, rest.disabled)} py-3`}>
        <textarea id={id} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${id}-msg` : undefined} rows={3}
          className="min-w-0 flex-1 resize-none bg-transparent outline-none placeholder:text-ink-3 text-[16px]" {...rest} />
      </div>
    </Shell>
  );
}

export function SelectField({ label, helper, error, icon, className, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} helper={helper} error={error} className={className}>
      <div className={`${fieldBox(error, rest.disabled)} h-12 relative`}>
        {icon && <span className="text-ink-3 shrink-0" aria-hidden>{icon}</span>}
        <select id={id} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${id}-msg` : undefined}
          className="min-w-0 flex-1 appearance-none bg-transparent outline-none pr-7 text-[16px]" {...rest}>{children}</select>
        <ChevronDown className="pointer-events-none absolute right-3.5 size-5 text-ink-3" aria-hidden />
      </div>
    </Shell>
  );
}

export function Checkbox({ label, checked, onChange, tone = 'pine', id: idProp }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; tone?: 'pine' | 'danger'; id?: string }) {
  const auto = useId(); const id = idProp ?? auto;
  return (
    <label htmlFor={id} className="flex items-start gap-3 cursor-pointer select-none py-1">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className={`mt-0.5 size-[22px] shrink-0 rounded-[6px] ${tone === 'danger' ? 'accent-[var(--color-danger)]' : 'accent-[var(--color-pine)]'}`} />
      <span className="t-body-m text-ink">{label}</span>
    </label>
  );
}
