import { useParams } from 'react-router-dom';
import { CheckCircle2, Plus, Archive } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import type { Item, Viewer } from '../lib/types';
import { ItemCard } from '../components/ItemCard';
import { ButtonLink } from '../components/ui/Button';
import { Spinner } from '../components/ui/Feedback';

export default function ReportSuccess() {
  const { id } = useParams();
  const d = useFetch<{ item: Item; viewer: Viewer }>(`/api/items/${id}`);
  return (
    <div className="container-page flex flex-col items-center gap-7 py-12 text-center md:py-16">
      <span className="flex size-24 items-center justify-center rounded-full bg-success-bg"><CheckCircle2 className="size-12 text-success" aria-hidden /></span>
      <h1 className="t-display-xl">It’s on the shelf.</h1>
      <p className="t-body-l max-w-[640px] text-ink-2">Your {d.data?.item.title.toLowerCase() ?? 'item'} is now listed with a frosted photo. We’ll notify you the moment someone answers your question correctly.</p>
      <div className="grid w-full max-w-[800px] items-start gap-8 text-left md:grid-cols-[320px_1fr]">
        {d.data ? <ItemCard item={d.data.item} /> : <Spinner />}
        <div className="card flex flex-col gap-5 rounded-[24px] p-7">
          <h2 className="t-h3">What happens next</h2>
          <ol className="flex flex-col gap-4">
            {[['An owner answers your question', 'Wrong answers are blocked after three tries.'], ['You get a notification', 'A private chat opens only with the verified owner.'], [`Meet at the ${d.data?.item.handover.spotName ?? 'handover spot'}`, 'Both tap “Confirm handover” — you earn trust points.']].map(([t, b], i) => (
              <li key={t} className="flex gap-3.5"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pine t-label text-white">{i + 1}</span><span><span className="block t-title">{t}</span><span className="block t-body-s text-ink-3">{b}</span></span></li>))}
          </ol>
          <div className="flex flex-wrap gap-3"><ButtonLink to="/my-items" icon={<Archive className="size-5" aria-hidden />}>View my reports</ButtonLink><ButtonLink to="/report" variant="secondary" icon={<Plus className="size-5" aria-hidden />}>Report another</ButtonLink></div>
        </div>
      </div>
    </div>
  );
}
