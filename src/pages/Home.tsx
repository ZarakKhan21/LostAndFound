import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, Camera, ChevronRight, Handshake, MapPin, MessageSquare, Search, Archive, User as UserIcon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useMeta } from '../lib/meta';
import { useFetch } from '../lib/useFetch';
import type { Item } from '../lib/types';
import { greeting, dateLong } from '../lib/format';
import { ItemCard } from '../components/ItemCard';
import { Chip } from '../components/ui/Chip';
import { ButtonLink } from '../components/ui/Button';
import { EmptyState, Alert } from '../components/ui/Feedback';
import { SkeletonCard } from '../components/ui/Misc';

type MyItem = { id: string; status: string; title: string; conversationId: string | null };

export function SearchBox({ initial = '', large = false }: { initial?: string; large?: boolean }) {
  const [q, setQ] = useState(initial); const nav = useNavigate();
  const submit = (e: FormEvent) => { e.preventDefault(); nav(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); };
  return (
    <form role="search" onSubmit={submit} className={`flex items-center gap-3 rounded-full border border-line bg-surface px-5 shadow-sm focus-within:border-pine-600 ${large ? 'h-14' : 'h-12'}`}>
      <Search className="size-[22px] shrink-0 text-ink-3" aria-hidden />
      <label htmlFor="shelf-search" className="sr-only">Search the shelf</label>
      <input id="shelf-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search keys, bottles, cards…" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3" />
      <button type="submit" className="rounded-full px-3 py-1.5 t-label text-pine hover:bg-pine-tint">Search</button>
    </form>
  );
}

export function Home() {
  const { user } = useAuth();
  const meta = useMeta();
  const items = useFetch<{ total: number; items: Item[] }>('/api/items?limit=6');
  const stats = useFetch<{ waiting: number; places: { id: string; name: string; count: number }[] }>('/api/items/stats');
  const reported = useFetch<{ items: MyItem[] }>(user ? '/api/me/items?tab=reported' : null, [user?.id]);
  const claimed = useFetch<{ items: MyItem[] }>(user ? '/api/me/items?tab=claimed' : null, [user?.id]);
  const handovers = [...(reported.data?.items ?? []), ...(claimed.data?.items ?? [])].filter((i) => i.status === 'claimed');
  const waitingMine = (reported.data?.items ?? []).filter((i) => i.status === 'available').length;
  const empty = !items.loading && !items.error && items.data?.total === 0;

  return (
    <div className="container-page flex flex-col gap-7 py-8 md:py-12">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><p className="t-overline text-brass-text">{dateLong(new Date().toISOString())}</p>
          <h1 className="t-display-l">{user ? `${greeting()}, ${user.firstName}.` : 'The lost-property shelf'}</h1></div>
        <div className="w-full md:w-[520px]"><SearchBox large /></div>
      </div>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="list" aria-label="Browse by category">
        <span role="listitem"><Chip selected>All items</Chip></span>
        {meta?.categories.map((c) => <span role="listitem" key={c.id}><Link to={`/search?category=${c.id}`} className="inline-flex h-9 items-center whitespace-nowrap rounded-full border border-line-strong bg-surface px-3.5 t-label text-ink-2 hover:bg-subtle">{c.label}</Link></span>)}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <section aria-labelledby="just-found" className="flex flex-col gap-5">
          <div className="flex items-center gap-2">
            <div className="flex-1"><h2 id="just-found" className="t-h2">Just found</h2><p className="t-body-s text-ink-3">Photos stay frosted until an owner proves it’s theirs</p></div>
            {!!items.data?.total && <ButtonLink to="/search" variant="ghost" icon={<ArrowRight className="size-5" aria-hidden />}>See all {items.data.total}</ButtonLink>}
          </div>
          {items.error && <Alert type="error" title="We can’t load the shelf right now">{items.error.message} <button className="underline" onClick={() => items.reload()}>Try again</button></Alert>}
          {empty ? (
            <div className="card"><EmptyState icon={<Archive className="size-8" />} title="The shelf is quiet right now" body="No items are waiting for their owners. That’s good news — check back later, or report something you found." action={<ButtonLink to="/report" icon={<Camera className="size-5" aria-hidden />}>Report a found item</ButtonLink>} /></div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy={items.loading}>
              {items.loading && !items.data ? Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />) : items.data?.items.map((it) => <ItemCard key={it.id} item={it} />)}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4" aria-label="Your activity">
          {user ? (<>
            <div className="card flex flex-col gap-3.5 rounded-[20px] p-5">
              <h2 className="t-title">Your activity</h2>
              <Link to={handovers[0]?.conversationId ? `/chats/${handovers[0].conversationId}` : '/my-items'} className="flex items-center gap-3 rounded-[12px] hover:bg-subtle">
                <span className="flex size-10 items-center justify-center rounded-[12px] bg-warning-bg"><Handshake className="size-5 text-warning" aria-hidden /></span>
                <span><span className="block t-label">{handovers.length} handover{handovers.length === 1 ? '' : 's'} to arrange</span><span className="block t-body-s text-ink-3">{handovers[0]?.title ?? 'Nothing pending'}</span></span>
              </Link>
              <Link to="/my-items" className="flex items-center gap-3 rounded-[12px] hover:bg-subtle">
                <span className="flex size-10 items-center justify-center rounded-[12px] bg-info-bg"><Archive className="size-5 text-info" aria-hidden /></span>
                <span><span className="block t-label">{waitingMine} item{waitingMine === 1 ? '' : 's'} you reported</span><span className="block t-body-s text-ink-3">Waiting for their owners</span></span>
              </Link>
              {handovers[0]?.conversationId && <ButtonLink to={`/chats/${handovers[0].conversationId}`} full icon={<MessageSquare className="size-5" aria-hidden />}>Open chat</ButtonLink>}
            </div>
            <Link to="/me" className="flex flex-col gap-3 rounded-[20px] bg-inverse p-5 text-white">
              <span className="flex items-center gap-2 t-label"><Award className="size-5 text-brass" aria-hidden />Your trust points</span>
              <span className="t-display-l">{user.points}</span>
              {user.nextAt != null && (<>
                <span className="h-2 overflow-hidden rounded-full bg-pine-hover"><span className="block h-full rounded-full bg-brass" style={{ width: `${Math.max(4, Math.min(100, (user.points / user.nextAt) * 100))}%` }} /></span>
                <span className="t-body-s text-white/80">{user.pointsToNext} points to {user.nextLevel}. Return one more item to get closer.</span>
              </>)}
            </Link>
          </>) : (
            <div className="card flex flex-col gap-3 rounded-[20px] p-5"><h2 className="t-title">Found or lost something?</h2><p className="t-body-s text-ink-2">Sign in to answer questions, report items and chat privately.</p><ButtonLink to="/signin" full icon={<UserIcon className="size-5" aria-hidden />}>Sign in</ButtonLink></div>
          )}
          <div className="card flex flex-col gap-1 rounded-[20px] p-5">
            <h2 className="t-title mb-1">Browse by place</h2>
            {(stats.data?.places ?? []).slice(0, 6).map((p) => (
              <Link key={p.id} to={`/search?place=${p.id}`} className="flex items-center gap-2.5 rounded-[10px] px-1 py-2 hover:bg-subtle">
                <MapPin className="size-[18px] text-brass-text" aria-hidden /><span className="flex-1">{p.name}</span><span className="t-label text-ink-3">{p.count}</span><ChevronRight className="size-[18px] text-ink-3" aria-hidden />
              </Link>))}
            {stats.data && !stats.data.places.length && <p className="t-body-s text-ink-3">No items waiting anywhere right now.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
