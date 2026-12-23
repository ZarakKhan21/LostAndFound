import { Link } from 'react-router-dom';
import { Award, Handshake, MapPin, ArrowRight } from 'lucide-react';
import type { Story } from '../lib/types';
import { dateShort, duration } from '../lib/format';
import { Avatar } from './ui/Status';

export function StoryCard({ story, linked = true }: { story: Story; linked?: boolean }) {
  const inner = (
    <>
      <div className="flex flex-col gap-2.5 bg-pine p-6">
        <p className="flex items-center gap-2 t-overline text-white/85"><Handshake className="size-[18px] text-brass" aria-hidden />Returned story · {dateShort(story.createdAt)}</p>
        <h3 className="t-h1 text-white">{story.headline}</h3>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1.5 t-label-s text-ink-2"><MapPin className="size-3.5" aria-hidden />{story.foundPlace}</span>
          <ArrowRight className="size-3.5 text-ink-3" aria-hidden />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1.5 t-label-s text-ink-2"><Handshake className="size-3.5" aria-hidden />{story.handoverSpot}</span>
        </div>
        {story.thankNote && <p className="t-quote">“{story.thankNote}”</p>}
        <div className="mt-auto flex items-center gap-2.5">
          <Avatar name={story.finder.firstName} />
          <div className="min-w-0 flex-1"><p className="t-label">Found by {story.finder.firstName}</p><p className="t-body-s text-ink-3">Returned in {duration(story.durationMinutes)}</p></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brass-soft px-2.5 py-1.5 t-label-s text-brass-text"><Award className="size-4" aria-hidden />+{story.pointsAwarded} pts</span>
        </div>
      </div>
    </>
  );
  const cls = 'card flex flex-col overflow-hidden rounded-[20px] shadow-sm';
  return linked ? <Link to={`/stories/${story.id}`} className={`${cls} transition-shadow hover:shadow-md`}>{inner}</Link> : <article className={cls}>{inner}</article>;
}
