import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, Bell, BookOpen, Building2, Check, Handshake, LockOpen, MessageSquare } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import { Chip } from '../components/ui/Chip';
import { Button } from '../components/ui/Button';
import { EmptyState, Spinner } from '../components/ui/Feedback';

type N = { id: number; type: string; title: string; body: string; link: string | null; read: boolean; createdAt: string };
const ICON: Record<string, typeof Bell> = { verified: LockOpen, message: MessageSquare, proposal: Handshake, confirm: Handshake, wrong_answer: AlertTriangle, points: Award, story: BookOpen, returned: Handshake, office: Building2 };
const GROUPS: Record<string, string[]> = { all: [], verifications: ['verified', 'wrong_answer', 'returned', 'confirm'], messages: ['message', 'proposal'], points: ['points', 'story'] };

export default function Notifications() {
  const r = useFetch<{ notifications: N[] }>('/api/me/notifications');
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState('all');
  const list = (r.data?.notifications ?? []).filter((n) => f === 'all' || GROUPS[f]!.includes(n.type));
  const today = list.filter((n) => Date.now() - new Date(n.createdAt).getTime() < 864e5);
  const earlier = list.filter((n) => !today.includes(n));
  const open = async (n: N) => { if (!n.read) { await api(`/api/me/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {}); void refresh(); } if (n.link) nav(n.link); else void r.reload(true); };
  const readAll = async () => { await api('/api/me/notifications/read-all', { method: 'POST' }); await r.reload(true); void refresh(); };
  const Group = ({ title, items }: { title: string; items: N[] }) => items.length ? (
    <section className="flex flex-col gap-2.5" aria-label={title}><h2 className="t-overline text-ink-3">{title}</h2>
      <ul className="card overflow-hidden rounded-[20px]">{items.map((n) => { const I = ICON[n.type] ?? Bell; return (
        <li key={n.id} className="border-b border-line last:border-0"><button onClick={() => open(n)} className={`flex w-full items-start gap-3 p-4 text-left hover:bg-subtle ${n.read ? '' : 'bg-pine-tint/40'}`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pine-tint text-pine"><I className="size-5" aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block t-label">{n.title}</span><span className="block t-body-s text-ink-2">{n.body}</span><span className="block t-label-s text-ink-3">{timeAgo(n.createdAt)}</span></span>
          {!n.read && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brass"><span className="sr-only">Unread</span></span>}
        </button></li>); })}</ul></section>) : null;
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-8 md:py-10">
      <div className="flex items-center gap-3"><h1 className="t-display-l flex-1">Notifications</h1><Button variant="ghost" icon={<Check className="size-5" aria-hidden />} onClick={readAll}>Mark all as read</Button></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter notifications">{[['all', 'All'], ['verifications', 'Verifications'], ['messages', 'Messages'], ['points', 'Points']].map(([v, l]) => <Chip key={v} selected={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
      {r.loading && !r.data ? <Spinner /> : list.length === 0 ? <div className="card"><EmptyState icon={<Bell className="size-8" />} title="You’re all caught up" body="We’ll let you know when someone answers your question, messages you, or you earn points." /></div>
        : <><Group title="Today" items={today} /><Group title="Earlier" items={earlier} /></>}
    </div>
  );
}
