import { useNavigate } from 'react-router-dom';
import { Award, Handshake, LockOpen, Clock, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useMeta } from '../lib/meta';
import { useFetch } from '../lib/useFetch';
import { dateShort, duration } from '../lib/format';
import { Avatar, TrustBadge } from '../components/ui/Status';
import { Button, ButtonLink } from '../components/ui/Button';
import { Spinner } from '../components/ui/Feedback';

type P = { stats: { returned: number; recovered: number; avgReturnMinutes: number | null; reported: number }; ledger: { delta: number; reason: string; created_at: string }[]; medals: { id: string; label: string; earned: boolean }[] };

export default function Profile() {
  const { user, logout } = useAuth();
  const meta = useMeta();
  const nav = useNavigate();
  const p = useFetch<P>('/api/me/profile', [user?.points]);
  if (!user) return null;
  const levels = meta?.trust.levels ?? [];
  const max = levels[levels.length - 1]?.min ?? 400;
  const pct = Math.max(2, Math.min(100, (Math.max(0, user.points) / max) * 100));
  const label = (r: string) => meta?.trust.rules.find((x) => x.key === r)?.label ?? r;
  return (
    <div className="container-page flex flex-col gap-7 py-8 md:py-12">
      <header className="card flex flex-col gap-5 rounded-[28px] p-6 md:flex-row md:items-center md:p-8">
        <Avatar name={user.name} size="lg" />
        <div className="flex-1"><h1 className="t-display-l">{user.name}</h1><p className="text-ink-3">{user.role === 'staff' ? `Campus staff · ${user.staffDesk ?? ''}` : 'Student'} · joined {new Date(user.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p></div>
        <TrustBadge level={user.level} points={user.points} />
        <Button variant="secondary" icon={<LogOut className="size-5" aria-hidden />} onClick={async () => { nav('/welcome'); await logout(); }}>Sign out</Button>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3.5 rounded-[24px] bg-inverse p-7 text-white" aria-label="Trust level progress">
            <p className="flex items-center gap-2 t-h2"><Award className="size-[22px] text-brass" aria-hidden />{user.points} trust points</p>
            <div className="h-2.5 overflow-hidden rounded-full bg-pine-hover" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, user.points)} aria-label="Points toward Campus Hero"><div className="h-full rounded-full bg-brass" style={{ width: `${pct}%` }} /></div>
            <div className="flex justify-between t-label-s text-white/75">{levels.map((l) => <span key={l.name}>{l.name} {l.min}</span>)}</div>
            {user.nextLevel && <p className="t-body-s text-white/80">{user.pointsToNext} points to {user.nextLevel}.</p>}
          </section>
          {p.loading && !p.data ? <Spinner /> : p.data && (<>
            <div className="grid grid-cols-3 gap-3 md:gap-4">
              {[[Handshake, String(p.data.stats.returned), 'items you returned'], [LockOpen, String(p.data.stats.recovered), 'items you recovered'], [Clock, duration(p.data.stats.avgReturnMinutes), 'your average return']].map(([I, n, l]) => { const Icon = I as typeof Clock; return (
                <div key={l as string} className="card flex flex-col gap-1.5 rounded-[20px] p-3.5 md:p-5"><Icon className="size-[22px] text-brass-text" aria-hidden /><span className="t-h1">{n as string}</span><span className="t-body-s text-ink-3">{l as string}</span></div>); })}
            </div>
            <section className="card flex flex-col gap-4 rounded-[24px] p-6" aria-labelledby="medals"><h2 id="medals" className="t-h3">Medals</h2>
              <ul className="flex flex-wrap gap-4">{p.data.medals.map((m) => (
                <li key={m.id} className="flex w-[104px] flex-col items-center gap-2 text-center"><span className={`flex size-16 items-center justify-center rounded-full ${m.earned ? 'bg-brass-soft text-brass-text' : 'bg-muted text-ink-4'}`}><Award className="size-7" aria-hidden /></span><span className={`t-label-s ${m.earned ? '' : 'text-ink-4'}`}>{m.label}<span className="sr-only">{m.earned ? ' — earned' : ' — not yet'}</span></span></li>))}</ul>
            </section>
            {p.data.ledger.length > 0 && <section className="card flex flex-col gap-2 rounded-[24px] p-6"><h2 className="t-h3 mb-2">Recent points</h2>
              {p.data.ledger.map((l, i) => <p key={i} className="flex items-center gap-3 border-b border-line pb-2 last:border-0"><span className="flex-1 t-body-s text-ink-2">{label(l.reason)}</span><span className="t-label-s text-ink-3">{dateShort(l.created_at)}</span><span className={`w-12 text-right t-title ${l.delta > 0 ? 'text-success' : 'text-danger'}`}>{l.delta > 0 ? '+' : '−'}{Math.abs(l.delta)}</span></p>)}</section>}
          </>)}
        </div>
        <aside className="card flex h-fit flex-col gap-3 rounded-[24px] p-6" aria-labelledby="rules">
          <h2 id="rules" className="t-h3">How trust points work</h2>
          {meta?.trust.rules.map((r) => <p key={r.key} className="flex items-center gap-3 py-1.5"><span className="flex-1 text-ink-2">{r.label}</span><span className={`t-title ${r.delta > 0 ? 'text-success' : 'text-danger'}`}>{r.delta > 0 ? '+' : '−'}{Math.abs(r.delta)}</span></p>)}
          <p className="flex gap-2 t-body-s text-ink-3"><ShieldCheck className="size-4 shrink-0" aria-hidden />Points are awarded by the server when a handover completes — they can’t be edited by users.</p>
          <ButtonLink to="/my-items" variant="secondary">My items</ButtonLink>
        </aside>
      </div>
    </div>
  );
}
