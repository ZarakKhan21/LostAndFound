import { Award } from 'lucide-react';
import type { ItemStatus } from '../../lib/types';

const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  available: { label: 'Waiting for owner', cls: 'bg-info-bg text-info', dot: 'bg-info' },
  claimed: { label: 'Handover pending', cls: 'bg-warning-bg text-warning', dot: 'bg-warning' },
  returned: { label: 'Returned', cls: 'bg-success-bg text-success', dot: 'bg-success' },
  withdrawn: { label: 'Withdrawn', cls: 'bg-muted text-ink-3', dot: 'bg-ink-4' },
  office: { label: 'Held at office', cls: 'bg-pine-soft text-pine', dot: 'bg-pine' },
  locked: { label: 'Locked', cls: 'bg-danger-bg text-danger', dot: 'bg-danger' },
};
export function StatusPill({ status }: { status: ItemStatus | 'office' | 'locked' }) {
  const s = STATUS[status];
  return <span className={`inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 t-label-s ${s.cls}`}><span className={`size-2 rounded-full ${s.dot}`} aria-hidden />{s.label}</span>;
}

const LEVEL: Record<string, string> = {
  Newcomer: 'bg-muted text-ink-2', Helper: 'bg-pine-soft text-pine', Guardian: 'bg-brass-soft text-brass-text', 'Campus Hero': 'bg-inverse text-white',
};
export function TrustBadge({ level, points }: { level: string; points: number }) {
  return (
    <span className={`inline-flex h-7 w-fit items-center gap-1.5 rounded-full px-2.5 t-label-s ${LEVEL[level] ?? LEVEL.Newcomer}`}>
      <Award className={`size-4 ${level === 'Campus Hero' ? 'text-brass' : ''}`} aria-hidden />{level} · {points} pts
    </span>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'size-8 t-label-s' : size === 'lg' ? 'size-16 t-h3' : 'size-10 t-label';
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-pine-soft text-pine ${s}`} aria-hidden>{ini}</span>;
}
