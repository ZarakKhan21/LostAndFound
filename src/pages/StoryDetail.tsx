import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, Camera, ChevronLeft, Handshake, Heart, LockOpen, MapPin, MessageSquare, ShieldCheck, Building2 } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import type { Story } from '../lib/types';
import { clock, dateLong, duration } from '../lib/format';
import { Avatar, TrustBadge } from '../components/ui/Status';
import { EmptyState, Spinner } from '../components/ui/Feedback';
import { ButtonLink } from '../components/ui/Button';

export default function StoryDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const r = useFetch<{ story: Story }>(`/api/stories/${id}`, [user?.id]);
  const [thanks, setThanks] = useState<{ count: number; done: boolean } | null>(null);
  if (r.loading && !r.data) return <div className="container-page py-16"><Spinner /></div>;
  if (r.error || !r.data) return <div className="container-page py-16"><EmptyState icon={<Handshake className="size-8" />} title="Story not found" body="It may have been removed." action={<ButtonLink to="/stories">All stories</ButtonLink>} /></div>;
  const s = r.data.story; const t = s.timeline!;
  const count = thanks?.count ?? s.thanksCount; const done = thanks?.done ?? s.viewer.thanked;
  const thank = async () => { if (!user || done) return; const x = await api<{ thanksCount: number }>(`/api/stories/${s.id}/thanks`, { method: 'POST' }); setThanks({ count: x.thanksCount, done: true }); };
  const events = [
    [MapPin, `Found at the ${s.foundPlace}`, clock(t.foundAt)], [Camera, 'Reported with a frosted photo', `by ${s.finder.firstName} · ${clock(t.reportedAt)}`],
    ...(t.verifiedAt && t.via === 'handover' ? [[LockOpen, 'Owner answered the secret question', clock(t.verifiedAt)], [MessageSquare, 'Handover agreed in private chat', s.handoverSpot]] : []),
    [t.via === 'office' ? Building2 : Handshake, t.via === 'office' ? 'Handed over by campus staff' : 'Both confirmed the handover', `${clock(t.returnedAt)} · ${duration(s.durationMinutes)} after reporting`],
  ] as const;
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7 px-4 py-8 md:py-10">
      <Link to="/stories" className="flex w-fit items-center gap-1 t-label text-pine hover:underline"><ChevronLeft className="size-[18px]" aria-hidden />All stories</Link>
      <header className="flex flex-col gap-4 rounded-[28px] bg-pine p-7 md:p-10">
        <p className="flex items-center gap-2 t-overline text-white/85"><Handshake className="size-[18px] text-brass" aria-hidden />Returned story · {dateLong(t.returnedAt)}</p>
        <h1 className="t-display-xl text-white">{s.headline}</h1>
      </header>
      {s.thankNote && <blockquote className="card flex flex-col gap-3 rounded-[24px] p-7"><p className="t-display-l">“{s.thankNote}”</p><footer className="t-body-s text-ink-3">— the owner, in their thank-you note</footer></blockquote>}
      <section className="card rounded-[24px] p-7" aria-labelledby="tl"><h2 id="tl" className="t-h3 mb-4">How it came home</h2>
        <ol>{events.map(([I, title, sub], i) => { const Icon = I as typeof MapPin; const last = i === events.length - 1; return (
          <li key={title as string} className="flex gap-4"><div className="flex flex-col items-center"><span className={`flex size-10 items-center justify-center rounded-full ${last ? 'bg-success-bg text-success' : 'bg-pine-tint text-pine'}`}><Icon className="size-5" aria-hidden /></span>{!last && <span className="h-6 w-0.5 bg-line" aria-hidden />}</div>
            <div className="pt-2"><p className="t-title">{title as string}</p><p className="t-body-s text-ink-3">{sub as string}</p></div></li>); })}</ol>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card flex items-center gap-3 rounded-[20px] p-5"><Avatar name={s.finder.firstName} /><div className="flex flex-1 flex-col gap-1"><span className="t-label">{s.finder.firstName} · finder</span><TrustBadge level={s.finder.level} points={s.finder.points} /></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brass-soft px-2.5 py-1.5 t-label-s text-brass-text"><Award className="size-4" aria-hidden />+{s.pointsAwarded} pts</span></div>
        <button onClick={thank} disabled={!user || done} className="card flex items-center gap-3 rounded-[20px] p-5 text-left enabled:hover:bg-subtle disabled:cursor-default">
          <span className={`flex size-10 items-center justify-center rounded-full ${done ? 'bg-danger text-white' : 'bg-danger-bg text-danger'}`}><Heart className="size-5" fill={done ? 'currentColor' : 'none'} aria-hidden /></span>
          <span><span className="block t-label">{count} {count === 1 ? 'person' : 'people'} said thanks</span><span className="block t-body-s text-ink-3">{!user ? 'Sign in to thank the finder' : done ? 'You thanked the finder' : 'Tap to thank the finder'}</span></span>
        </button>
      </div>
      <p className="flex gap-2.5 rounded-[14px] bg-pine-tint p-4 t-body-s text-pine"><ShieldCheck className="size-[18px] shrink-0" aria-hidden />Stories never show the photo, the secret question or the answer — and the owner stays anonymous.</p>
    </div>
  );
}
