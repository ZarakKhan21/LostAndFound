import { useState } from 'react';
import { ImageOff, Info, Archive } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { loadDraft, clearDraft } from '../lib/draft';
import { timeAgo, dateShort } from '../lib/format';
import { StatusPill } from '../components/ui/Status';
import { ButtonLink, Button } from '../components/ui/Button';
import { EmptyState, Spinner, Alert } from '../components/ui/Feedback';

type Row = { id: string; title: string; status: 'available' | 'claimed' | 'returned' | 'withdrawn'; categoryLabel: string; placeName: string; spotName: string; createdAt: string; returnedAt: string | null; verifiedAt: string | null; holdAtOffice: boolean; wrongAnswers?: number; conversationId: string | null; storyId: string | null; photoUrl: string };

export default function MyItems() {
  const [tab, setTab] = useState<'reported' | 'claimed'>('reported');
  const r = useFetch<{ items: Row[] }>(`/api/me/items?tab=${tab}`);
  const reported = useFetch<{ items: Row[] }>('/api/me/items?tab=reported');
  const claimed = useFetch<{ items: Row[] }>('/api/me/items?tab=claimed');
  const [draft, setDraft] = useState(loadDraft);
  const meta = (it: Row) => {
    if (it.status === 'returned') return `Returned ${it.returnedAt ? dateShort(it.returnedAt) : ''}${it.storyId ? ' · story published' : ''}`;
    if (it.status === 'claimed') return `Owner verified ${it.verifiedAt ? timeAgo(it.verifiedAt) : ''} · ${it.spotName}`;
    if (it.status === 'withdrawn') return 'Withdrawn — not on the shelf';
    return `Reported ${timeAgo(it.createdAt)}${tab === 'reported' ? ` · ${it.wrongAnswers ? `${it.wrongAnswers} wrong answer${it.wrongAnswers === 1 ? '' : 's'} so far` : 'no wrong answers'}` : ''}`;
  };
  return (
    <div className="container-page flex flex-col gap-6 py-8 md:py-12">
      <h1 className="t-display-l">My items</h1>
      <div role="tablist" aria-label="My items" className="flex w-fit gap-1 rounded-full bg-muted p-1">
        {([['reported', `Reported by me${reported.data ? ` · ${reported.data.items.length}` : ''}`], ['claimed', `Claimed by me${claimed.data ? ` · ${claimed.data.items.length}` : ''}`]] as const).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`rounded-full px-4 py-2.5 t-label ${tab === v ? 'bg-surface text-ink shadow-sm' : 'text-ink-2'}`}>{l}</button>))}
      </div>
      {r.error && <Alert type="error" title="Couldn’t load your items">{r.error.message}</Alert>}
      <ul className="flex flex-col gap-3" aria-busy={r.loading}>
        {tab === 'reported' && draft?.savedAt && (
          <li className="card flex flex-wrap items-center gap-4 rounded-[20px] p-4">
            <span className="flex h-[72px] w-24 items-center justify-center rounded-[12px] bg-muted"><ImageOff className="size-6 text-ink-3" aria-hidden /></span>
            <div className="min-w-0 flex-1"><p className="t-title">Draft · {draft.title || 'Untitled item'}</p><p className="t-body-s text-ink-3">Saved {timeAgo(draft.savedAt)} on this device · step {draft.step} of 6</p></div>
            <div className="flex gap-2"><Button variant="secondary" onClick={() => { clearDraft(); setDraft(null); }}>Discard</Button><ButtonLink to="/report">Continue draft</ButtonLink></div>
          </li>)}
        {r.loading && !r.data ? <li><Spinner /></li> : r.data?.items.map((it) => (
          <li key={it.id} className="card flex flex-wrap items-center gap-4 rounded-[20px] p-4">
            <img src={it.photoUrl} alt="" className="h-[72px] w-24 rounded-[12px] bg-muted object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5"><p className="t-title">{it.title}</p><StatusPill status={it.status === 'available' && it.holdAtOffice ? 'office' : it.status} /></div>
              <p className="t-body-s text-ink-3">{meta(it)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {it.status === 'claimed' && it.conversationId && <ButtonLink to={`/chats/${it.conversationId}`}>Open chat</ButtonLink>}
              {it.storyId && <ButtonLink to={`/stories/${it.storyId}`} variant={it.status === 'returned' ? 'primary' : 'secondary'}>View story</ButtonLink>}
              {it.status === 'available' && <ButtonLink to={`/items/${it.id}`} variant="secondary">Manage</ButtonLink>}
            </div>
          </li>))}
      </ul>
      {r.data?.items.length === 0 && !(tab === 'reported' && draft?.savedAt) && (
        <div className="card"><EmptyState icon={<Archive className="size-8" />} title={tab === 'reported' ? 'You haven’t reported anything yet' : 'You haven’t claimed anything yet'}
          body={tab === 'reported' ? 'Found something on campus? Reporting takes about a minute.' : 'Lost something? Search the shelf and answer the finder’s question.'}
          action={tab === 'reported' ? <ButtonLink to="/report">Report a found item</ButtonLink> : <ButtonLink to="/search">Search the shelf</ButtonLink>} /></div>)}
      <p className="flex items-center gap-2.5 rounded-[14px] bg-info-bg p-3.5 t-body-s text-info"><Info className="size-[18px] shrink-0" aria-hidden />You see clear photos of items you reported or verified. Everyone else sees them frosted.</p>
    </div>
  );
}
