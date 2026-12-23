import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import type { Story } from '../lib/types';
import { duration } from '../lib/format';
import { StoryCard } from '../components/StoryCard';
import { Chip } from '../components/ui/Chip';
import { EmptyState, Spinner, Alert } from '../components/ui/Feedback';

export default function Stories() {
  const [filter, setFilter] = useState<'all' | 'week' | 'fastest'>('all');
  const r = useFetch<{ stories: Story[]; stats: { returned: number; avgMinutes: number | null; topPlace: string | null } }>(`/api/stories?filter=${filter}&limit=30`);
  return (
    <div className="container-page flex flex-col gap-7 py-8 md:py-12">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div><p className="t-overline text-brass-text">Community</p><h1 className="t-display-l">Returned stories</h1><p className="text-ink-2">Every return on campus, told without the private bits.</p></div>
        {r.data && <dl className="flex gap-3">
          {[[String(r.data.stats.returned), 'returned so far'], [duration(r.data.stats.avgMinutes), 'average time'], [r.data.stats.topPlace ?? '—', 'top spot']].map(([n, l]) => (
            <div key={l} className="card px-4 py-3"><dd className="t-h2 text-pine">{n}</dd><dt className="t-label-s text-ink-3">{l}</dt></div>))}
        </dl>}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter stories">
        {([['all', 'All'], ['week', 'This week'], ['fastest', 'Fastest returns']] as const).map(([v, l]) => <Chip key={v} selected={filter === v} onClick={() => setFilter(v)}>{l}</Chip>)}
      </div>
      {r.error && <Alert type="error" title="Couldn’t load stories">{r.error.message}</Alert>}
      {r.loading && !r.data ? <Spinner /> : r.data?.stories.length === 0 ? (
        <div className="card"><EmptyState icon={<BookOpen className="size-8" />} title="No stories yet" body="When an owner and a finder both confirm a handover, the return shows up here." /></div>
      ) : (
        <div className="columns-1 gap-7 md:columns-2 xl:columns-3 [&>*]:mb-7 [&>*]:break-inside-avoid">{r.data?.stories.map((s) => <StoryCard key={s.id} story={s} />)}</div>
      )}
    </div>
  );
}
