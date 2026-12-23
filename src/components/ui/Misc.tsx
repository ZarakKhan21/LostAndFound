import { KeyRound } from 'lucide-react';

export function Stepper({ current, steps }: { current: number; steps: string[] }) {
  return (
    <ol className="flex gap-2" aria-label="Report progress">
      {steps.map((s, i) => {
        const n = i + 1; const state = n < current ? 'done' : n === current ? 'current' : 'todo';
        return (
          <li key={s} className="flex min-w-0 flex-1 flex-col gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span className={`h-1 rounded-full ${state === 'done' ? 'bg-pine' : state === 'current' ? 'bg-brass' : 'bg-muted'}`} aria-hidden />
            <span className={`hidden truncate sm:block ${state === 'current' ? 't-label text-ink' : 't-label-s'} ${state === 'todo' ? 'text-ink-3' : 'text-ink'}`}>{n}. {s}</span>
          </li>
        );
      })}
      <li className="sr-only">Step {current} of {steps.length}: {steps[current - 1]}</li>
    </ol>
  );
}

export function Attempts({ left, max = 3, lockedLabel }: { left: number; max?: number; lockedLabel?: string }) {
  const tone = left === 0 ? 'text-danger' : left === 1 ? 'text-warning' : 'text-ink-2';
  return (
    <p className="flex items-center gap-1.5" aria-live="polite">
      {Array.from({ length: max }, (_, i) => <KeyRound key={i} className={`size-[18px] ${i < left ? 'text-pine' : 'text-ink-4'}`} aria-hidden />)}
      <span className={`ml-1.5 t-label ${tone}`}>{left === 0 ? lockedLabel ?? 'Locked' : `${left} of ${max} attempts left`}</span>
    </p>
  );
}

export function SkeletonCard() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="aspect-[10/7] bg-muted animate-pulse-soft" />
      <div className="flex flex-col gap-2.5 p-4">
        <div className="h-3 w-16 rounded bg-muted animate-pulse-soft" /><div className="h-4 w-3/4 rounded bg-muted animate-pulse-soft" />
        <div className="h-3 w-1/2 rounded bg-muted animate-pulse-soft" /><div className="h-5 w-28 rounded-full bg-muted animate-pulse-soft" />
      </div>
    </div>
  );
}
