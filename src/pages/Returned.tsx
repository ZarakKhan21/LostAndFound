import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2 } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { api, ApiError } from '../lib/api';
import type { Story } from '../lib/types';
import { StoryCard } from '../components/StoryCard';
import { TextField } from '../components/ui/Field';
import { Button, ButtonLink } from '../components/ui/Button';
import { Spinner, useToast } from '../components/ui/Feedback';

/** C7 · Returned — story created. Owner can add a thank-you note (+2 pts to finder). */
export default function Returned() {
  const { storyId } = useParams();
  const r = useFetch<{ story: Story }>(`/api/stories/${storyId}`);
  const toast = useToast();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!r.data) return <div className="container-page py-16"><Spinner /></div>;
  const s = r.data.story;
  const owner = s.viewer.isOwner && !s.thankNote;
  const save = async () => {
    if (note.trim().length < 3) { setErr('Write at least a few words.'); return; }
    setBusy(true); setErr('');
    try { await api(`/api/stories/${s.id}/note`, { method: 'POST', body: { note } }); toast({ type: 'success', title: 'Thank-you note added', body: `${s.finder.firstName} earned +2 points.` }); await r.reload(true); }
    catch (e) { setErr(e instanceof ApiError ? e.message : 'Couldn’t save.'); } finally { setBusy(false); }
  };
  return (
    <div className="container-page grid items-center gap-12 py-10 md:py-16 lg:grid-cols-[1fr_440px]">
      <div className="flex flex-col gap-5">
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-success-bg px-3 py-1.5 t-label text-success"><CheckCircle2 className="size-4" aria-hidden />Both confirmed</span>
        <h1 className="t-display-xl">Returned. Nice one.</h1>
        <p className="t-body-l max-w-[560px] text-ink-2">{s.viewer.isOwner ? 'It’s officially back with you.' : 'You handed it back to its owner.'} We turned the return into a story — no secret question, answer or photo is ever shown in it.</p>
        <div className="flex max-w-[560px] items-center gap-4 rounded-[20px] bg-inverse p-5 text-white">
          <span className="flex size-12 items-center justify-center rounded-[14px] bg-pine"><Award className="size-6 text-brass" aria-hidden /></span>
          <div><p className="t-title">{s.viewer.isFinder ? `You earned +${s.pointsAwarded} trust points` : `${s.finder.firstName} earned +${s.pointsAwarded} trust points`}</p><p className="t-body-s text-white/80">{s.durationMinutes < 180 ? 'Fast-return bonus included (under 3 hours).' : 'Thanks for keeping campus honest.'}</p></div>
        </div>
        {owner && <div className="flex max-w-[560px] flex-col gap-3"><TextField label="Say thanks (optional, shown on the story)" value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} error={err} helper="Keep it short and kind — no personal details." placeholder="Got it back before my exam!" />
          <div className="flex flex-wrap gap-3"><Button icon={<BookOpen className="size-5" aria-hidden />} loading={busy} onClick={save}>Add note to story</Button><ButtonLink to="/shelf" variant="secondary">Back to shelf</ButtonLink></div></div>}
        {!owner && <div className="flex gap-3"><ButtonLink to={`/stories/${s.id}`} icon={<BookOpen className="size-5" aria-hidden />}>View story</ButtonLink><ButtonLink to="/shelf" variant="secondary">Back to shelf</ButtonLink></div>}
      </div>
      <div className="shadow-lg rounded-[20px]"><StoryCard story={s} /></div>
    </div>
  );
}
