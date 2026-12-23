import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import type { Item } from '../lib/types';
import { timeAgo } from '../lib/format';
import { ProtectedImage } from './ProtectedImage';
import { StatusPill } from './ui/Status';

export function ItemCard({ item }: { item: Item }) {
  const status = item.status === 'available' && item.handover.holdAtOffice && item.handover.officeReceivedAt ? 'office' : item.status;
  return (
    <Link to={`/items/${item.id}`} className="card group flex flex-col overflow-hidden shadow-sm transition-shadow hover:shadow-md focus-visible:shadow-md">
      <ProtectedImage src={item.imageUrl} alt={item.title} rounded="rounded-none" className="aspect-[10/7]" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate t-overline text-brass-text">{item.categoryLabel}</span>
          <span className="shrink-0 whitespace-nowrap t-label-s text-ink-3">{item.status === 'returned' && item.returnedAt ? `Returned ${timeAgo(item.returnedAt)}` : `Found ${timeAgo(item.foundAt)}`}</span>
        </div>
        <h3 className="t-title group-hover:underline decoration-line-strong underline-offset-4">{item.title}</h3>
        <p className="flex items-center gap-1.5 t-body-s text-ink-2"><MapPin className="size-4 text-ink-3" aria-hidden />{item.place.name}{item.place.detail ? ` · ${item.place.detail}` : ''}</p>
        <div className="mt-auto pt-1"><StatusPill status={status} /></div>
      </div>
    </Link>
  );
}
