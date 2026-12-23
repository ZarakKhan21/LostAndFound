import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Check, Droplet, Handshake, KeyRound, LockOpen, MapPin, Search, ShieldCheck, X } from 'lucide-react';
import frosted from '../assets/keys-frosted.jpg';
import { ButtonLink } from '../components/ui/Button';
import { Attempts } from '../components/ui/Misc';
import { StoryCard } from '../components/StoryCard';
import { useFetch } from '../lib/useFetch';
import type { Story } from '../lib/types';
import { duration } from '../lib/format';

export function Landing() {
  const stories = useFetch<{ stories: Story[]; stats: { returned: number; avgMinutes: number | null } }>('/api/stories?limit=3');
  const s = stories.data?.stats;
  return (
    <div>
      {/* HERO */}
      <section className="container-page grid items-center gap-12 pb-20 pt-10 md:pt-16 lg:grid-cols-[1fr_560px]">
        <div className="flex flex-col gap-6">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-pine-tint px-3 py-1.5 t-label text-pine"><ShieldCheck className="size-4" aria-hidden />Campus lost &amp; found · COMSATS Abbottabad</span>
          <h1 className="t-display-xl max-w-[560px]">Lost something on campus? Prove it’s yours.</h1>
          <p className="t-body-l max-w-[540px] text-ink-2">Finders post a frosted photo and a secret question. Only the real owner can answer it — then the photo clears and a private chat opens to plan the handover.</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/search" icon={<Search className="size-5" aria-hidden />}>I lost something</ButtonLink>
            <ButtonLink to="/report" variant="secondary" icon={<Camera className="size-5" aria-hidden />}>I found something</ButtonLink>
          </div>
          <dl className="flex flex-wrap gap-8 pt-4">
            <div><dt className="sr-only">Items returned</dt><dd className="t-h1 text-pine">{s?.returned ?? '—'}</dd><p className="t-body-s text-ink-3">items returned so far</p></div>
            <div><dt className="sr-only">Average time to return</dt><dd className="t-h1 text-pine">{duration(s?.avgMinutes)}</dd><p className="t-body-s text-ink-3">average time to return</p></div>
            <div><dt className="sr-only">Public descriptions</dt><dd className="t-h1 text-pine">0</dd><p className="t-body-s text-ink-3">public item descriptions</p></div>
          </dl>
        </div>
        <div className="relative mx-auto w-full max-w-[560px] pb-24 pr-4 md:pb-28" aria-label="Example: a frosted listing with a secret question" role="img">
          <div className="relative overflow-hidden rounded-[24px] shadow-lg">
            <img src={frosted} alt="" className="aspect-[4/3] w-full scale-110 object-cover" />
            <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-white/90 px-3.5 py-2 t-label text-pine shadow-md"><KeyRound className="size-[18px]" aria-hidden />Protected · answer to reveal</span>
            <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-inverse px-3 py-2 t-label-s text-white"><MapPin className="size-4 text-brass" aria-hidden />Found at the Library · 2h ago</span>
          </div>
          <div className="absolute bottom-0 right-0 flex w-[300px] flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 shadow-lg md:w-[340px]">
            <p className="flex items-center gap-2 t-overline text-brass-text"><KeyRound className="size-[18px]" aria-hidden />Finder’s question</p>
            <p className="t-title">What is printed on the key fob?</p>
            <div className="flex h-11 items-center rounded-[12px] border border-line-strong bg-subtle px-3.5 text-ink-3">Type your answer…</div>
            <Attempts left={3} />
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-surface py-20" aria-labelledby="how">
        <div className="container-page flex flex-col gap-10">
          <div><p className="t-overline text-brass-text">How it works</p><h2 id="how" className="t-display-l">Four steps. No public descriptions.</h2></div>
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Droplet, 'Snap & frost', 'The finder takes a photo. We blur it automatically so identifying details stay hidden.'],
              [KeyRound, 'Set the lock', 'The finder asks a question only the owner can answer — “What sticker is inside the cover?”'],
              [LockOpen, 'Owner unlocks', 'The owner answers. Get it right and the photo clears; three wrong tries locks it.'],
              [Handshake, 'Hand over & tell the story', 'Meet at a safe campus spot, both tap confirm, and the return becomes a story.'],
            ].map(([Icon, t, b], i) => { const I = Icon as typeof Droplet; return (
              <li key={t as string} className="flex flex-col gap-3.5 rounded-[20px] bg-canvas p-6">
                <div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-[14px] bg-pine"><I className="size-6 text-brass" aria-hidden /></span><span className="t-h2 text-ink-4" aria-hidden>0{i + 1}</span></div>
                <h3 className="t-h3">{t as string}</h3><p className="text-ink-2">{b as string}</p>
              </li>); })}
          </ol>
        </div>
      </section>

      {/* WHY */}
      <section className="container-page grid items-center gap-12 py-20 lg:grid-cols-[1fr_auto]" aria-labelledby="why">
        <div className="flex flex-col gap-4"><p className="t-overline text-brass-text">Why not a WhatsApp group?</p><h2 id="why" className="t-display-l max-w-[560px]">Anyone can copy a public description. Nobody can copy what only the owner knows.</h2></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[{ title: 'Public post', good: false, rows: ['Item described in detail for everyone', 'Anyone can claim it', 'Finder can’t verify', 'Phone numbers shared in groups'] },
            { title: 'Lost & Found Stories', good: true, rows: ['Photo frosted, details hidden', 'Owner proves it with a secret answer', '3 attempts, then a lockout', 'Private chat only after verification'] }].map((c) => (
            <div key={c.title} className={`flex flex-col gap-3.5 rounded-[20px] p-6 sm:w-[300px] ${c.good ? 'bg-pine text-white' : 'card'}`}>
              <h3 className="t-h3">{c.title}</h3>
              <ul className="flex flex-col gap-3">{c.rows.map((r) => <li key={r} className="flex gap-2.5">{c.good ? <Check className="mt-0.5 size-5 shrink-0 text-brass" aria-hidden /> : <X className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />}<span className={c.good ? 'text-white' : 'text-ink-2'}>{r}</span></li>)}</ul>
            </div>))}
        </div>
      </section>

      {/* STORIES */}
      <section className="bg-pine-tint py-20" aria-labelledby="stories">
        <div className="container-page flex flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="t-overline text-brass-text">Returned recently</p><h2 id="stories" className="t-display-l">Every return becomes a story.</h2></div>
            <ButtonLink to="/stories" variant="ghost" icon={<ArrowRight className="size-5" aria-hidden />}>Read all stories</ButtonLink></div>
          <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">{stories.data?.stories.map((st) => <StoryCard key={st.id} story={st} />)}</div>
        </div>
      </section>

      <footer className="bg-inverse py-12 text-white">
        <div className="container-page flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex-1"><p className="t-h3">Lost &amp; Found Stories</p><p className="t-body-s text-white/75">An HCI project · Proof of Ownership — COMSATS University Islamabad, Abbottabad Campus</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-6 t-label"><Link to="/stories" className="hover:underline">Stories</Link><Link to="/search" className="hover:underline">Search the shelf</Link><Link to="/register" className="hover:underline">Create account</Link></nav>
        </div>
      </footer>
    </div>
  );
}
