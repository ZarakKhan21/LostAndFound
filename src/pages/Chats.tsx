import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, Building2, Check, CheckCircle2, ChevronLeft, Clock, Eye, Flag, Handshake, Lock, Mail, MoreHorizontal, Send } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useMeta } from '../lib/meta';
import { useFetch } from '../lib/useFetch';
import type { Conversation, Message } from '../lib/types';
import { clock, timeAgo, toLocalInput } from '../lib/format';
import { CampusMap } from '../components/CampusMap';
import { ReportDialog } from '../components/ReportDialog';
import { StatusPill, Avatar } from '../components/ui/Status';
import { Button, ButtonLink } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { SelectField, TextField } from '../components/ui/Field';
import { Alert, Dialog, EmptyState, Spinner, useToast } from '../components/ui/Feedback';

type ListItem = { id: string; itemId: string; itemTitle: string; itemStatus: string; role: string; otherName: string; lastMessage: string | null; lastAt: string | null; photoUrl: string };
const QUICK = ['I’m on my way', 'I’m at the desk', 'Running 5 min late', 'Can we do another time?'];

function Thumb({ src, size = 56 }: { src: string; size?: number }) {
  return <img src={src} alt="" className="shrink-0 rounded-[12px] bg-muted object-cover" style={{ width: size, height: size }} />;
}

export default function Chats() {
  const { id } = useParams();
  const list = useFetch<{ conversations: ListItem[] }>('/api/conversations', [id]);
  return (
    <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)] lg:h-[calc(100dvh-72px)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className={`flex-col gap-3 border-line bg-surface p-4 lg:flex lg:overflow-y-auto lg:border-r lg:p-5 ${id ? 'hidden' : 'flex'}`} aria-label="Private chats">
        <h1 className="flex items-center gap-2 t-h3"><Mail className="size-5 text-pine" aria-hidden />Private chats</h1>
        <p className="t-body-s text-ink-3">Chats open only after ownership is verified.</p>
        {list.loading && !list.data && <Spinner />}
        {list.data?.conversations.length === 0 && <EmptyState icon={<Mail className="size-8" />} title="No chats yet" body="When an owner answers your question correctly — or you prove something is yours — a private chat appears here." />}
        <ul className="flex flex-col gap-1">
          {list.data?.conversations.map((c) => (
            <li key={c.id}><Link to={`/chats/${c.id}`} aria-current={c.id === id ? 'page' : undefined} className={`flex items-center gap-3 rounded-[14px] p-3 ${c.id === id ? 'bg-pine-tint' : 'hover:bg-subtle'}`}>
              <Thumb src={c.photoUrl} />
              <span className="min-w-0 flex-1"><span className="block truncate t-label">{c.itemTitle}</span>
                <span className="block truncate t-body-s text-ink-3">{c.otherName} · {c.itemStatus === 'returned' ? 'Returned' : c.lastMessage ?? 'New chat'}</span></span>
              {c.lastAt && <span className="t-label-s text-ink-4">{timeAgo(c.lastAt)}</span>}
            </Link></li>))}
        </ul>
      </aside>
      {id ? <Thread key={id} id={id} onChange={() => list.reload(true)} /> : (
        <div className="hidden items-center justify-center lg:flex"><EmptyState icon={<Lock className="size-8" />} title="Pick a chat" body="Every conversation here is sealed — only you and the other person can read it." /></div>
      )}
    </div>
  );
}

function Thread({ id, onChange }: { id: string; onChange: () => void }) {
  const { user, refresh } = useAuth();
  const meta = useMeta();
  const nav = useNavigate();
  const toast = useToast();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [proposeOpen, setProposeOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);

  const load = useCallback(async (full = false) => {
    try {
      const r = await api<Conversation>(`/api/conversations/${id}${full ? '' : `?after=${lastId.current}`}`);
      setConv((prev) => {
        // Polling and post-send refreshes can overlap — merge by id so nothing shows twice.
        const msgs = full || !prev ? r.messages : [...prev.messages, ...r.messages.filter((m) => !prev.messages.some((x) => x.id === m.id))];
        if (msgs.length) lastId.current = msgs[msgs.length - 1]!.id;
        return { ...r, messages: msgs };
      });
      setErr(null);
    } catch (e) { if (e instanceof ApiError) setErr(e); }
  }, [id]);
  useEffect(() => { lastId.current = 0; void load(true); }, [load]);
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 3000); return () => clearInterval(t); }, [load]);
  const count = conv?.messages.length ?? 0;
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [count]);
  // Proposal status changes need a full refresh (they mutate existing messages).
  const reloadFull = async () => { await load(true); onChange(); };

  if (err) return <div className="p-8"><EmptyState icon={<Lock className="size-8" />} title={err.status === 404 ? 'Chat not found' : 'Can’t load this chat'} body={err.status === 404 ? 'It may belong to someone else — chats are private to the two people involved.' : err.message} action={<ButtonLink to="/chats" variant="secondary">All chats</ButtonLink>} /></div>;
  if (!conv) return <div className="p-8"><Spinner /></div>;

  const send = async (body: string, e?: FormEvent) => {
    e?.preventDefault(); if (!body.trim()) return;
    setSending(true);
    try { await api(`/api/conversations/${id}/messages`, { method: 'POST', body: { body } }); setText(''); await load(); onChange(); }
    catch (er) { toast({ type: 'error', title: 'Message not sent', body: er instanceof ApiError ? er.message : '' }); } finally { setSending(false); }
  };
  const respond = async (m: Message, accept: boolean) => {
    try { await api(`/api/conversations/${id}/proposals/${m.id}/respond`, { method: 'POST', body: { accept } }); await reloadFull(); }
    catch (er) { toast({ type: 'error', title: 'Couldn’t respond', body: er instanceof ApiError ? er.message : '' }); }
  };
  const confirm = async () => {
    setBusy(true);
    try {
      const r = await api<{ returned: boolean; storyId?: string }>(`/api/items/${conv.item.id}/handover/confirm`, { method: 'POST' });
      setConfirmOpen(false); await reloadFull(); void refresh();
      if (r.returned && r.storyId) nav(`/returned/${r.storyId}`);
      else toast({ type: 'info', title: 'Thanks — you confirmed', body: `Waiting for ${conv.other.firstName} to confirm too.` });
    } catch (er) { toast({ type: 'error', title: 'Couldn’t confirm', body: er instanceof ApiError ? er.message : '' }); } finally { setBusy(false); }
  };
  const block = async () => {
    try { await api('/api/safety/blocks', { method: 'POST', body: { conversationId: id } }); setBlockOpen(false); toast({ type: 'info', title: `${conv.other.firstName} is blocked`, body: 'They can’t message you anymore.' }); await reloadFull(); }
    catch (er) { toast({ type: 'error', title: 'Couldn’t block', body: er instanceof ApiError ? er.message : '' }); }
  };

  const mine = conv.role === 'finder' ? conv.confirmations.finder : conv.confirmations.owner;
  const theirs = conv.role === 'finder' ? conv.confirmations.owner : conv.confirmations.finder;
  const active = conv.item.status === 'claimed';
  const planSpot = conv.plan ? meta?.handoverSpots.find((s) => s.id === conv.plan!.spotId) : null;
  const zone = meta?.zones.find((z) => z.name === conv.item.placeName);
  const statusText = conv.item.status === 'returned' ? 'Returned' : conv.plan ? 'Plan agreed' : 'Arranging handover';

  const planPanel = (
    <div className="flex flex-col gap-4">
      <h2 className="t-h3">Handover plan</h2>
      <CampusMap compact selected={zone?.id} pin={zone ? { x: zone.x + zone.w / 2, y: zone.y + zone.h / 2 } : null} />
      <dl className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5"><Building2 className="size-[18px] text-brass-text" aria-hidden /><div><dt className="t-label-s text-ink-3">Where</dt><dd className="t-label">{conv.plan?.spotName ?? `${conv.item.defaultSpotName} (suggested)`}</dd></div></div>
        <div className="flex items-center gap-2.5"><Clock className="size-[18px] text-brass-text" aria-hidden /><div><dt className="t-label-s text-ink-3">When</dt><dd className="t-label">{conv.plan ? `${new Date(conv.plan.time).toLocaleDateString('en-GB', { weekday: 'short' })} · ${clock(conv.plan.time)}` : 'Not agreed yet'}</dd></div></div>
      </dl>
      {planSpot && <p className="t-body-s text-ink-3">{planSpot.hours}</p>}
      <ol className="flex flex-col gap-2.5 rounded-[14px] bg-subtle p-4" aria-label="Handover progress">
        {[['Ownership verified', true], ['Time & place agreed', !!conv.plan], [`You confirmed`, mine], [`${conv.other.firstName} confirmed`, theirs]].map(([t, done]) => (
          <li key={t as string} className="flex items-center gap-2.5"><span className={`flex size-[22px] items-center justify-center rounded-full ${done ? 'bg-success' : 'border-2 border-line-strong bg-surface'}`}>{done ? <Check className="size-3.5 text-white" aria-hidden /> : null}</span>
            <span className={`t-label ${done ? 'text-ink' : 'text-ink-3'}`}>{t as string}<span className="sr-only">{done ? ' — done' : ' — pending'}</span></span></li>))}
      </ol>
      {active && <Button full icon={<Handshake className="size-5" aria-hidden />} disabled={mine || conv.blocked} onClick={() => setConfirmOpen(true)}>{mine ? 'You confirmed' : 'Confirm handover'}</Button>}
      {active && <Button full variant="secondary" disabled={conv.blocked} onClick={() => setProposeOpen(true)}>Propose a time &amp; place</Button>}
      {conv.storyId && <ButtonLink to={`/stories/${conv.storyId}`} full variant="secondary">Read the story</ButtonLink>}
      <p className="t-body-s text-ink-3">Tap confirm only when the item is in the owner’s hands. Both of you must confirm.</p>
      <div className="flex gap-4">
        <button onClick={() => setReportOpen(true)} className="flex items-center gap-1.5 t-label text-danger hover:underline"><Flag className="size-4" aria-hidden />Report</button>
        {!conv.blocked && <button onClick={() => setBlockOpen(true)} className="flex items-center gap-1.5 t-label text-danger hover:underline"><Ban className="size-4" aria-hidden />Block</button>}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100dvh-56px)] flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden">
      <section className="flex min-w-0 flex-1 flex-col bg-canvas" aria-label={`Chat about ${conv.item.title}`}>
        <header className="sticky top-14 z-10 flex items-center gap-3 border-b border-line bg-surface px-3 py-3 md:px-6 lg:static">
          <Link to="/chats" className="flex size-10 items-center justify-center rounded-full hover:bg-subtle lg:hidden" aria-label="All chats"><ChevronLeft className="size-6" /></Link>
          <Thumb src={conv.item.photoUrl} size={44} />
          <div className="min-w-0 flex-1"><p className="truncate t-title">{conv.item.title}</p><p className="t-body-s text-ink-3">with {conv.other.firstName} · {conv.other.level}</p></div>
          <span className="hidden sm:inline"><StatusPill status={conv.item.status} /></span>
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" className="flex size-10 items-center justify-center rounded-full border border-line hover:bg-subtle" aria-label="More options"><MoreHorizontal className="size-5" /></button>
            {menu && (
              <div role="menu" tabIndex={-1} className="absolute right-0 top-12 z-20 flex w-56 flex-col gap-0.5 rounded-[16px] border border-line bg-surface p-2 shadow-lg" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
                <Link role="menuitem" to={`/items/${conv.item.id}`} className="flex h-11 items-center gap-2.5 rounded-[10px] px-3 t-label hover:bg-subtle"><Eye className="size-[18px]" aria-hidden />View item</Link>
                <button role="menuitem" onClick={() => { setMenu(false); setReportOpen(true); }} className="flex h-11 items-center gap-2.5 rounded-[10px] px-3 t-label text-danger hover:bg-danger-bg"><Flag className="size-[18px]" aria-hidden />Report {conv.other.firstName}</button>
                {!conv.blocked && <button role="menuitem" onClick={() => { setMenu(false); setBlockOpen(true); }} className="flex h-11 items-center gap-2.5 rounded-[10px] px-3 t-label text-danger hover:bg-danger-bg"><Ban className="size-[18px]" aria-hidden />Block {conv.other.firstName}</button>}
              </div>)}
          </div>
        </header>
        <div className="flex items-center gap-2.5 border-b border-line bg-brass-soft px-4 py-2.5 lg:hidden"><Handshake className="size-[18px] text-brass-text" aria-hidden /><span className="flex-1 t-label">{conv.plan ? `${conv.plan.spotName} · ${clock(conv.plan.time)}` : statusText}</span>{active && !mine && <button className="t-label text-pine" onClick={() => setConfirmOpen(true)}>Confirm</button>}</div>
        <ol className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4 md:p-6" aria-live="polite" aria-relevant="additions">
          {conv.messages.map((m) => <Bubble key={m.id} m={m} other={conv.other.firstName} onRespond={respond} active={active && !conv.blocked} />)}
          <div ref={endRef} />
        </ol>
        {conv.blocked ? <div className="border-t border-line bg-surface p-4"><Alert type="warning" title="Messaging is turned off">One of you blocked the other. If you still need the item, ask campus staff at the handover desk.</Alert></div>
          : conv.item.status === 'returned' ? <div className="border-t border-line bg-surface p-4 text-center t-body-s text-ink-3">This handover is complete — the chat is now read-only.</div> : (
          <form onSubmit={(e) => send(text, e)} className="sticky bottom-0 flex flex-col gap-2.5 border-t border-line bg-surface px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-3 md:px-6">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1" role="group" aria-label="Quick replies">{QUICK.map((q) => <Chip key={q} onClick={() => send(q)} disabled={sending}>{q}</Chip>)}</div>
            <div className="flex items-center gap-3">
              <label htmlFor="msg" className="sr-only">Message</label>
              <input id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Write a message…" autoComplete="off" className="h-12 min-w-0 flex-1 rounded-full border border-line-strong bg-subtle px-4 text-[16px] outline-none focus:border-pine-600" />
              <button type="submit" disabled={sending || !text.trim()} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-pine text-white disabled:bg-muted disabled:text-ink-4" aria-label="Send"><Send className="size-5" /></button>
            </div>
          </form>)}
      </section>
      <aside className="border-l border-line bg-surface p-5 lg:w-[340px] lg:overflow-y-auto lg:p-6" aria-label="Handover plan">{planPanel}</aside>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Confirm the handover" labelledBy="confirm-title">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="flex size-[72px] items-center justify-center rounded-full bg-brass-soft"><Handshake className="size-9 text-brass-text" aria-hidden /></span>
          <h2 id="confirm-title" className="t-h2">{conv.role === 'owner' ? 'Did you get your item?' : 'Did you hand it over?'}</h2>
          <p className="text-ink-2">{conv.role === 'owner' ? 'Confirm only when it’s in your hands.' : 'Confirm only once the owner has it.'} When both of you confirm, it’s marked returned and a story is created.</p>
          <div className="grid w-full grid-cols-2 gap-3">
            {[[conv.other.firstName + (conv.role === 'owner' ? ' (finder)' : ' (owner)'), theirs], [`You (${conv.role})`, mine]].map(([n, done]) => (
              <div key={n as string} className={`flex flex-col items-center gap-2 rounded-[16px] p-3.5 ${done ? 'bg-success-bg' : 'border border-line bg-subtle'}`}>
                <Avatar name={(n as string).startsWith('You') ? user?.name ?? 'You' : conv.other.firstName} /><span className="t-label">{n as string}</span>
                <span className={`flex items-center gap-1.5 t-label-s ${done ? 'text-success' : 'text-ink-3'}`}>{done ? <CheckCircle2 className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}{done ? 'Confirmed' : 'Waiting'}</span>
              </div>))}
          </div>
          <div className="grid w-full grid-cols-2 gap-3"><Button variant="secondary" onClick={() => setConfirmOpen(false)}>Not yet</Button><Button icon={<Check className="size-5" aria-hidden />} loading={busy} onClick={confirm}>{conv.role === 'owner' ? 'Yes, I have it' : 'Yes, handed over'}</Button></div>
        </div>
      </Dialog>
      <ProposeDialog open={proposeOpen} onClose={() => setProposeOpen(false)} conv={conv} onDone={reloadFull} />
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} name={conv.other.firstName} conversationId={id} onDone={() => reloadFull()} />
      <Dialog open={blockOpen} onClose={() => setBlockOpen(false)} title={`Block ${conv.other.firstName}?`}>
        <div className="flex flex-col gap-4"><span className="flex size-12 items-center justify-center rounded-full bg-danger-bg"><Ban className="size-[22px] text-danger" aria-hidden /></span>
          <h2 className="t-h2">Block {conv.other.firstName}?</h2><p className="text-ink-2">Neither of you will be able to send messages or claim each other’s items. Staff can still help with the handover.</p>
          <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setBlockOpen(false)}>Cancel</Button><Button variant="danger" onClick={block}>Block</Button></div></div>
      </Dialog>
    </div>
  );
}

function Bubble({ m, other, onRespond, active }: { m: Message; other: string; onRespond: (m: Message, accept: boolean) => void; active: boolean }) {
  if (m.kind === 'system') return <li className="flex justify-center"><span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-center t-label-s text-ink-3"><Lock className="size-3.5 shrink-0" aria-hidden />{m.body} · {clock(m.createdAt)}</span></li>;
  if (m.kind === 'proposal' && m.proposal) {
    const p = m.proposal; const mine = m.from === 'me';
    return (
      <li className={`flex ${mine ? 'justify-end' : ''}`}><div className={`flex w-full max-w-[380px] flex-col gap-3 rounded-[16px] border-2 bg-surface p-4 ${p.status === 'accepted' ? 'border-success' : p.status === 'pending' ? 'border-brass' : 'border-line opacity-70'}`}>
        <p className="flex items-center gap-2 t-label text-brass-text"><Handshake className="size-[18px]" aria-hidden />Handover proposed by {mine ? 'you' : other}</p>
        <p className="flex items-center gap-2 t-title"><Building2 className="size-[18px] text-ink-2" aria-hidden />{p.spotName}</p>
        <p className="flex items-center gap-2 t-title"><Clock className="size-[18px] text-ink-2" aria-hidden />{new Date(p.time).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {clock(p.time)}</p>
        {p.status === 'pending' && !mine && active ? (
          <div className="flex flex-wrap gap-2"><Button icon={<Check className="size-5" aria-hidden />} onClick={() => onRespond(m, true)}>Accept</Button><Button variant="secondary" onClick={() => onRespond(m, false)}>Suggest another time</Button></div>
        ) : <p className={`t-label-s ${p.status === 'accepted' ? 'text-success' : 'text-ink-3'}`}>{p.status === 'accepted' ? 'Accepted' : p.status === 'declined' ? 'Declined' : p.status === 'superseded' ? 'Replaced by a newer proposal' : `Waiting for ${other}`}</p>}
      </div></li>);
  }
  const mine = m.from === 'me';
  return (
    <li className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
      <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-[16px] px-3.5 py-2.5 md:max-w-[420px] ${mine ? 'rounded-br-[4px] bg-pine text-white' : 'rounded-bl-[4px] bg-muted text-ink'}`}><span className="sr-only">{mine ? 'You' : other}: </span>{m.body}</p>
      <span className="t-label-s text-ink-3">{clock(m.createdAt)}</span>
    </li>
  );
}

function ProposeDialog({ open, onClose, conv, onDone }: { open: boolean; onClose: () => void; conv: Conversation; onDone: () => void }) {
  const meta = useMeta();
  const toast = useToast();
  const [spot, setSpot] = useState(conv.item.defaultSpotId);
  const [time, setTime] = useState(() => { const d = new Date(Date.now() + 60 * 60_000); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); return toLocalInput(d); });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr('');
    try { await api(`/api/conversations/${conv.id}/proposals`, { method: 'POST', body: { spotId: spot, time: new Date(time).toISOString() } }); onClose(); onDone(); toast({ type: 'success', title: 'Proposal sent', body: `${conv.other.firstName} can accept it in the chat.` }); }
    catch (e) { setErr(e instanceof ApiError ? (Object.values(e.fields)[0] ?? e.message) : 'Couldn’t send.'); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Propose a handover">
      <div className="flex flex-col gap-4">
        <h2 className="t-h2">Propose a time &amp; place</h2>
        <SelectField label="Where" value={spot} onChange={(e) => setSpot(e.target.value)}>{meta?.handoverSpots.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.hours}</option>)}</SelectField>
        <TextField label="When" type="datetime-local" value={time} min={toLocalInput(new Date())} onChange={(e) => setTime(e.target.value)} error={err} />
        <div className="flex justify-end gap-3"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Send proposal</Button></div>
      </div>
    </Dialog>
  );
}
