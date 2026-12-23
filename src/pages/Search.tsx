import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Search as SearchIcon, SlidersHorizontal, WifiOff } from 'lucide-react';
import { useMeta } from '../lib/meta';
import { useFetch } from '../lib/useFetch';
import type { Item } from '../lib/types';
import { ItemCard } from '../components/ItemCard';
import { Chip, FilterTag } from '../components/ui/Chip';
import { SelectField } from '../components/ui/Field';
import { Button } from '../components/ui/Button';
import { Dialog, EmptyState } from '../components/ui/Feedback';
import { SkeletonCard } from '../components/ui/Misc';
import { SearchBox } from './Home';

const WHEN = [['today', 'Today'], ['3d', 'Last 3 days'], ['week', 'This week'], ['any', 'Any time']] as const;

export default function Search() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const q = params.get('q') ?? '';
  const cats = (params.get('category') ?? '').split(',').filter(Boolean);
  const place = params.get('place') ?? '';
  const when = params.get('when') ?? 'any';
  const all = params.get('status') === 'all';
  const sort = params.get('sort') ?? 'newest';
  const apiQs = useMemo(() => { const p = new URLSearchParams(params); p.set('limit', '24'); return p.toString(); }, [params]);
  const res = useFetch<{ total: number; items: Item[] }>(`/api/items?${apiQs}`);

  const set = (k: string, v: string | null) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const toggleCat = (id: string) => set('category', (cats.includes(id) ? cats.filter((c) => c !== id) : [...cats, id]).join(',') || null);
  const reset = () => setParams(q ? { q } : {}, { replace: true });
  const catLabel = (id: string) => meta?.categories.find((c) => c.id === id)?.label ?? id;
  const zoneLabel = (id: string) => meta?.zones.find((z) => z.id === id)?.name ?? id;
  const activeCount = cats.length + (place ? 1 : 0) + (when !== 'any' ? 1 : 0) + (all ? 1 : 0);

  const filters = (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2.5"><legend className="mb-2.5 t-label text-ink-2">Category</legend>
        <div className="flex flex-wrap gap-2">{meta?.categories.map((c) => <Chip key={c.id} selected={cats.includes(c.id)} onClick={() => toggleCat(c.id)}>{c.label}</Chip>)}</div>
      </fieldset>
      <SelectField label="Place found" value={place} onChange={(e) => set('place', e.target.value || null)}>
        <option value="">Anywhere on campus</option>
        {meta?.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
      </SelectField>
      <fieldset><legend className="mb-2.5 t-label text-ink-2">When</legend>
        <div className="flex flex-wrap gap-2">{WHEN.map(([v, l]) => <Chip key={v} selected={when === v} onClick={() => set('when', v === 'any' ? null : v)}>{l}</Chip>)}</div>
      </fieldset>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="t-body-s text-ink-2">Only items still waiting for an owner</span>
        <input type="checkbox" role="switch" checked={!all} onChange={(e) => set('status', e.target.checked ? null : 'all')} className="peer sr-only" />
        <span aria-hidden className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-pine-600 ${!all ? 'bg-pine' : 'bg-line-strong'}`}>
          <span className={`absolute top-[3px] size-5 rounded-full bg-surface transition-all ${!all ? 'left-[21px]' : 'left-[3px]'}`} /></span>
      </label>
    </div>
  );

  return (
    <div className="container-page flex flex-col gap-6 py-8 md:py-12">
      <div><h1 className="t-display-l">Search the shelf</h1><p className="text-ink-2">Filter by what it is, where it was found and when. Photos stay frosted.</p></div>
      <SearchBox key={q} initial={q} large />
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="card hidden h-fit flex-col gap-5 rounded-[20px] p-6 lg:flex" aria-label="Filters">
          <div className="flex items-center gap-2"><SlidersHorizontal className="size-5" aria-hidden /><h2 className="t-title flex-1">Filters</h2><button className="t-label text-pine hover:underline" onClick={reset}>Reset</button></div>
          {filters}
        </aside>
        <section className="flex flex-col gap-5" aria-labelledby="results">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="results" className="t-h3 flex-1" aria-live="polite">{res.loading ? 'Searching…' : res.data ? `${res.data.total} item${res.data.total === 1 ? '' : 's'} found${q ? ` for “${q}”` : ''}` : ''}</h2>
            <Button variant="secondary" className="lg:hidden" icon={<SlidersHorizontal className="size-5" aria-hidden />} onClick={() => setSheet(true)}>Filters{activeCount ? ` · ${activeCount}` : ''}</Button>
            <label className="flex items-center gap-2 t-label text-ink-3">Sort
              <select value={sort} onChange={(e) => set('sort', e.target.value === 'newest' ? null : e.target.value)} className="h-10 rounded-[10px] border border-line-strong bg-surface px-3 t-label text-ink">
                <option value="newest">Newest first</option><option value="found">Recently found</option>
              </select></label>
          </div>
          {activeCount > 0 && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
              {cats.map((c) => <FilterTag key={c} onRemove={() => toggleCat(c)}>{catLabel(c)}</FilterTag>)}
              {place && <FilterTag onRemove={() => set('place', null)}>{zoneLabel(place)}</FilterTag>}
              {when !== 'any' && <FilterTag onRemove={() => set('when', null)}>{WHEN.find((w) => w[0] === when)?.[1]}</FilterTag>}
              {all && <FilterTag onRemove={() => set('status', null)}>Including returned</FilterTag>}
              <button className="t-label-s text-ink-3 hover:underline" onClick={reset}>Clear all</button>
            </div>
          )}
          {res.error ? (
            <div className="card"><EmptyState icon={<WifiOff className="size-8" />} title="We can’t reach the shelf right now" body={res.error.isNetwork ? 'Check your connection. Nothing you entered has been lost.' : res.error.message} action={<Button onClick={() => res.reload()}>Try again</Button>} /></div>
          ) : res.loading && !res.data ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}</div>
          ) : res.data?.total === 0 ? (
            <div className="card"><EmptyState icon={<SearchIcon className="size-8" />} title={q ? `No “${q}” on the shelf` : 'Nothing matches these filters'}
              body="Try any place or a wider time range. New items are reported every day — check back soon."
              action={<><Button variant="secondary" onClick={reset}>Clear filters</Button><Button variant="ghost" icon={<Bell className="size-5" aria-hidden />} onClick={() => set('status', 'all')}>Include returned items</Button></>} /></div>
          ) : (
            <div className={`grid gap-6 sm:grid-cols-2 xl:grid-cols-3 ${res.loading ? 'opacity-60' : ''}`} aria-busy={res.loading}>{res.data?.items.map((it) => <ItemCard key={it.id} item={it} />)}</div>
          )}
        </section>
      </div>
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filters">
        <div className="mb-4 flex items-center"><h2 className="t-h3 flex-1">Filters</h2><button className="t-label text-pine" onClick={reset}>Reset</button></div>
        {filters}
        <Button full className="mt-6" onClick={() => setSheet(false)}>Show {res.data?.total ?? ''} items</Button>
      </Dialog>
    </div>
  );
}
