import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, Clock, EyeOff, Flag, Handshake, KeyRound, Lock, Mail, MapPin, MessageSquare, Search, Shield, Archive, Trash2 } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../lib/auth';
import { api, ApiError } from '../lib/api';
import type { Item, Viewer } from '../lib/types';
import { clock, foundLabel } from '../lib/format';
import { ProtectedImage } from '../components/ProtectedImage';
import { CampusMap } from '../components/CampusMap';
import { ReportDialog } from '../components/ReportDialog';
import { StatusPill, TrustBadge, Avatar } from '../components/ui/Status';
import { Button, ButtonLink } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { Alert, Dialog, EmptyState, Spinner, useToast } from '../components/ui/Feedback';
import { Attempts } from '../components/ui/Misc';

type Detail = { item: Item; viewer: Viewer; storyId: string | null };

function useCountdown(until?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!until) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [until]);
  if (!until) return null;
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return 0;
  return Math.ceil(ms / 60000);
}

export default function ItemDetail() {
  const { id } = useParams();
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const d = useFetch<Detail>(`/api/items/${id}`, [user?.id]);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState<{ left: number } | null>(null);
  const [inputErr, setInputErr] = useState('');
  const [checking, setChecking] = useState(false);
  const [justVerified, setJustVerified] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const minutesLeft = useCountdown(d.data?.viewer.lockedUntil);
  useEffect(() => { if (minutesLeft === 0) void d.reload(true); }, [minutesLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  if (d.loading && !d.data) return <div className="container-page py-16"><Spinner label="Opening the item…" /></div>;
  if (d.error) return (
    <div className="container-page py-16"><div className="card"><EmptyState icon={<Archive className="size-8" />} title={d.error.status === 404 ? 'This item isn’t on the shelf' : 'We couldn’t open this item'} body={d.error.status === 404 ? 'It may have been withdrawn by the finder.' : d.error.message} action={<ButtonLink to="/search" icon={<Search className="size-5" aria-hidden />}>Search the shelf</ButtonLink>} /></div></div>
  );
  const { item, viewer, storyId } = d.data!;
  const locked = !!viewer.lockedUntil && (minutesLeft ?? 0) > 0;
  const pill = locked ? 'locked' : item.status === 'available' && item.handover.holdAtOffice && item.handover.officeReceivedAt ? 'office' : item.status;

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (answer.trim().length < 2) { setInputErr('Type at least 2 characters.'); return; }
    setInputErr(''); setChecking(true);
    try {
      await api<{ conversationId: string }>(`/api/items/${id}/verify`, { method: 'POST', body: { answer } });
      setJustVerified(true); setWrong(null); setAnswer('');
      toast({ type: 'success', title: 'Ownership verified', body: 'The photo is clear and your private chat is open.' });
      await d.reload(true); void refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_ANSWER') { setWrong({ left: Number(err.data.attemptsLeft ?? 0) }); setAnswer(''); }
      else if (err instanceof ApiError && err.code === 'LOCKED') { setWrong(null); await d.reload(true); }
      else if (err instanceof ApiError && err.code === 'ALREADY_CLAIMED') { await d.reload(true); }
      else setInputErr(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally { setChecking(false); }
  };

  const withdraw = async () => {
    try { await api(`/api/items/${id}/withdraw`, { method: 'POST' }); toast({ type: 'info', title: 'Report withdrawn', body: 'It’s no longer on the shelf.' }); nav('/my-items'); }
    catch (e) { toast({ type: 'error', title: 'Couldn’t withdraw', body: e instanceof ApiError ? e.message : '' }); }
  };

  const attemptsLeft = wrong?.left ?? viewer.attemptsLeft ?? 3;

  let panel: JSX.Element;
  if (!viewer.signedIn) {
    panel = (<>
      <p className="flex items-center gap-2 t-overline text-brass-text"><KeyRound className="size-[18px]" aria-hidden />Prove it’s yours</p>
      <h2 className="t-h2">Answer the finder’s question</h2>
      <Question q={item.question} />
      <p className="text-ink-2">Sign in so we can limit attempts and open a private chat if you’re right.</p>
      <ButtonLink to={`/signin?next=/items/${item.id}`} full icon={<KeyRound className="size-5" aria-hidden />}>Sign in to answer</ButtonLink>
    </>);
  } else if (viewer.isFinder) {
    panel = (<>
      <p className="flex items-center gap-2 t-overline text-brass-text"><Shield className="size-[18px]" aria-hidden />You reported this item</p>
      <h2 className="t-h2">{item.status === 'available' ? 'Waiting for the owner' : item.status === 'claimed' ? 'Owner verified — plan the handover' : item.status === 'returned' ? 'Returned. Thank you!' : 'Withdrawn'}</h2>
      <Question q={item.question} label="Your question" />
      <p className="t-body-s text-ink-2">You see the clear photo; everyone else sees it frosted. {viewer.wrongAnswers ? `${viewer.wrongAnswers} wrong answer${viewer.wrongAnswers === 1 ? '' : 's'} so far — the item is still safe.` : 'No wrong answers so far.'}</p>
      {viewer.conversationId && <ButtonLink to={`/chats/${viewer.conversationId}`} full icon={<MessageSquare className="size-5" aria-hidden />}>Open private chat</ButtonLink>}
      {storyId && <ButtonLink to={`/stories/${storyId}`} full variant="secondary" icon={<BookOpen className="size-5" aria-hidden />}>Read the story</ButtonLink>}
      {item.status === 'available' && <Button variant="secondary" full icon={<Trash2 className="size-5" aria-hidden />} onClick={() => setWithdrawOpen(true)}>Withdraw report</Button>}
    </>);
  } else if (viewer.isClaimant) {
    panel = (<>
      <Alert type="success" title="Correct — ownership verified">The photo is now clear and a private chat with the finder is unlocked.</Alert>
      <h2 className="t-h2">{item.status === 'returned' ? 'It’s back with you' : 'Next: arrange the handover'}</h2>
      <p className="text-ink-2">{item.status === 'returned' ? 'Both of you confirmed the handover.' : `Message the finder, agree a time, and meet at the ${item.handover.spotName}. Both of you confirm with one tap when it’s done.`}</p>
      {viewer.conversationId && <ButtonLink to={`/chats/${viewer.conversationId}`} full icon={<Mail className="size-5" aria-hidden />}>Open private chat</ButtonLink>}
      {storyId && <ButtonLink to={`/stories/${storyId}`} full variant="secondary" icon={<BookOpen className="size-5" aria-hidden />}>Read the story</ButtonLink>}
      <p className="flex items-start gap-2 t-body-s text-ink-3"><Shield className="mt-0.5 size-4 shrink-0" aria-hidden />Meet in public campus spots only. Never share passwords or OTPs.</p>
    </>);
  } else if (item.status !== 'available') {
    panel = (<>
      <span className="flex size-14 items-center justify-center rounded-[16px] bg-success-bg"><Handshake className="size-7 text-success" aria-hidden /></span>
      <h2 className="t-h2">{item.status === 'returned' ? 'This item has already gone home' : 'Someone already proved this is theirs'}</h2>
      <p className="text-ink-2">{item.status === 'returned' ? 'Its owner verified it and both people confirmed the handover. Answers are closed, so no one else can unlock it.' : 'The finder and the verified owner are arranging the handover, so answers are closed.'}</p>
      {storyId && <ButtonLink to={`/stories/${storyId}`} full icon={<BookOpen className="size-5" aria-hidden />}>Read its story</ButtonLink>}
      <ButtonLink to="/search" full variant="secondary" icon={<Search className="size-5" aria-hidden />}>Search for a similar item</ButtonLink>
      <Alert type="info" title="Is this actually yours?">If you believe it went to the wrong person, report the listing — staff will review the handover record.</Alert>
    </>);
  } else if (viewer.blocked) {
    panel = (<><h2 className="t-h2">You can’t claim this item</h2><p className="text-ink-2">One of you has blocked the other. If it’s really yours, ask campus staff at the {item.handover.spotName} for help.</p></>);
  } else if (locked) {
    panel = (<>
      <span className="flex size-14 items-center justify-center rounded-[16px] bg-danger-bg"><Lock className="size-7 text-danger" aria-hidden /></span>
      <h2 className="t-h2">This item is locked for you</h2>
      <p className="text-ink-2">Three answers didn’t match. To protect the owner, you can try again in {minutesLeft} minute{minutesLeft === 1 ? '' : 's'}. We don’t reveal the answer or give hints.</p>
      <div className="flex items-center gap-3 rounded-[16px] bg-muted p-4"><Clock className="size-[22px] text-ink-2" aria-hidden /><span className="t-title">Try again at {clock(viewer.lockedUntil!)}</span></div>
      <Attempts left={0} lockedLabel={`Locked for ${minutesLeft} min`} />
      <Button full disabled icon={<KeyRound className="size-5" aria-hidden />}>Unlock</Button>
      <ButtonLink to="/search" full variant="secondary" icon={<Archive className="size-5" aria-hidden />}>Browse other items</ButtonLink>
      <p className="t-body-s text-ink-3">Think it’s yours but can’t remember? Visit the {item.handover.spotName} with proof — staff can verify in person.</p>
    </>);
  } else {
    panel = (
      <form onSubmit={verify} className="flex flex-col gap-[18px]" noValidate>
        <p className="flex items-center gap-2 t-overline text-brass-text"><KeyRound className="size-[18px]" aria-hidden />Prove it’s yours</p>
        <h2 className="t-h2">Answer the finder’s question</h2>
        <Question q={item.question} />
        {wrong && <Alert type="error" title="That answer didn’t match">{wrong.left === 1 ? 'You have 1 attempt left — after that, this item locks for 30 minutes.' : `Check the spelling or try a shorter answer. You have ${wrong.left} attempts left.`}</Alert>}
        <TextField label="Your answer" icon={<KeyRound className="size-5" />} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type what you remember…"
          autoComplete="off" maxLength={100} error={inputErr} helper="Not case-sensitive. Keep it short — one or two words is best." />
        <Attempts left={attemptsLeft} />
        <Button type="submit" full loading={checking} loadingText="Checking your answer…" icon={<KeyRound className="size-5" aria-hidden />}>Unlock</Button>
        <ul className="flex flex-col gap-2.5 pt-1">
          {[[Shield, 'Checked on our server — the finder never sees what you type.'], [Lock, '3 wrong answers lock this item for 30 minutes.'], [EyeOff, 'The photo stays frosted until you answer correctly.']].map(([I, t]) => { const Icon = I as typeof Lock; return <li key={t as string} className="flex gap-2.5 t-body-s text-ink-2"><Icon className="mt-0.5 size-[18px] shrink-0 text-ink-3" aria-hidden />{t as string}</li>; })}
        </ul>
      </form>
    );
  }

  const tone = viewer.isClaimant || (justVerified && !viewer.isFinder) ? 'border-2 border-success' : wrong ? 'border-2 border-danger' : 'border border-line';
  return (
    <div className="container-page flex flex-col gap-6 py-6 md:py-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 t-label"><Link to="/search" className="flex items-center gap-1 text-pine hover:underline"><ChevronLeft className="size-[18px]" aria-hidden />Back to shelf</Link><span className="text-ink-4">/</span><Link to={`/search?category=${item.category}`} className="text-ink-3 hover:underline">{item.categoryLabel}</Link></nav>
      <div className="grid gap-8 lg:grid-cols-[680px_1fr] lg:gap-x-10 lg:gap-y-5">
        <div className="flex flex-col gap-5 lg:col-start-1 lg:row-start-1">
          <ProtectedImage src={item.imageUrl} originalSrc={viewer.canSeeOriginal ? viewer.originalUrl : undefined} reveal={justVerified} alt={item.title} className="aspect-[4/3]" />
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1"><p className="t-overline text-brass-text">{item.categoryLabel}</p><h1 className="t-display-l">{item.title}</h1></div>
            <StatusPill status={pill} />
          </div>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[[MapPin, 'Found at', `${item.place.name}${item.place.detail ? ` · ${item.place.detail}` : ''}`], [Clock, 'Found', foundLabel(item.foundAt)], [Handshake, 'Handover spot', `${item.handover.spotName}${item.handover.holdAtOffice ? ' (held by staff)' : ''}`]].map(([I, l, v]) => { const Icon = I as typeof MapPin; return (
              <div key={l as string} className="card flex flex-col gap-1.5 p-4"><dt className="flex items-center gap-1.5 t-label-s text-ink-3"><Icon className="size-4 text-brass-text" aria-hidden />{l as string}</dt><dd className="t-label">{v as string}</dd></div>); })}
          </dl>
          {item.handover.availability && <p className="t-body-s text-ink-2">Finder is available: {item.handover.availability}</p>}
        </div>
        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <section aria-label="Verification" className={`flex flex-col gap-[18px] rounded-[24px] bg-surface p-6 shadow-md md:p-7 ${tone}`}>{panel}</section>
          <div className="card flex items-center gap-3 rounded-[20px] p-5">
            <Avatar name={item.finder.firstName} />
            <div className="flex flex-1 flex-col gap-1"><span className="t-label">Reported by {item.finder.firstName}</span><TrustBadge level={item.finder.level} points={item.finder.points} /></div>
            {user && !viewer.isFinder && <button onClick={() => setReportOpen(true)} className="flex items-center gap-1.5 rounded-[8px] px-2 py-1.5 t-label-s text-ink-3 hover:bg-subtle"><Flag className="size-4" aria-hidden />Report</button>}
          </div>
        </div>
        <div className="card flex flex-col gap-3 rounded-[20px] p-4 lg:col-start-1 lg:row-start-2"><h2 className="t-title">Where it was found</h2>
          <CampusMap selected={item.place.id} pin={item.place.x != null ? { x: item.place.x, y: item.place.y!, label: item.place.name } : null} />
        </div>
      </div>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} name={item.finder.firstName} itemId={item.id} />
      <Dialog open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Withdraw this report?">
        <div className="flex flex-col gap-4"><h2 className="t-h2">Withdraw this report?</h2><p className="text-ink-2">It will disappear from the shelf. Do this if you handed the item in elsewhere or reported it by mistake.</p>
          <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setWithdrawOpen(false)}>Keep it</Button><Button variant="danger" onClick={withdraw}>Withdraw</Button></div></div>
      </Dialog>
    </div>
  );
}

function Question({ q, label = 'Question from the finder' }: { q: string; label?: string }) {
  return <div className="flex flex-col gap-1 rounded-[16px] border border-line bg-subtle p-[18px]"><span className="t-label-s text-ink-3">{label}</span><p className="t-h3">{q}</p></div>;
}
