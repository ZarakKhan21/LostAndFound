import { useState } from 'react';
import { Archive, Check, Flag, Info, PackageCheck, ShieldCheck } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../lib/auth';
import { api, ApiError } from '../lib/api';
import { foundLabel, timeAgo } from '../lib/format';
import { StatusPill } from '../components/ui/Status';
import { Button } from '../components/ui/Button';
import { Dialog, EmptyState, Spinner, useToast, Alert } from '../components/ui/Feedback';

type SItem = { id: string; title: string; categoryLabel: string; placeName: string; desk: string; status: 'available' | 'claimed' | 'returned'; createdAt: string; receivedAt: string | null; returnedAt: string | null; handedInBy: string; verifiedClaimant: string | null; photoUrl: string };
type SReport = { id: string; reason: string; details: string | null; status: string; createdAt: string; reportedName: string; itemTitle: string | null; hasConversation: boolean };

export default function Staff() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'items' | 'reports'>('items');
  const items = useFetch<{ items: SItem[]; stats: { held: number; awaitingDropOff: number; toVerify: number; returnedThisMonth: number; older30: number } }>('/api/staff/items');
  const reports = useFetch<{ reports: SReport[] }>('/api/staff/reports');
  const [ret, setRet] = useState<SItem | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (path: string, ok: string) => {
    setBusy(true);
    try { await api(path, { method: 'POST' }); toast({ type: 'success', title: ok }); setRet(null); await items.reload(true); }
    catch (e) { toast({ type: 'error', title: 'Action failed', body: e instanceof ApiError ? e.message : '' }); } finally { setBusy(false); }
  };
  const resolve = async (id: string, decision: 'upheld' | 'dismissed') => {
    try { await api(`/api/staff/reports/${id}/resolve`, { method: 'POST', body: { decision } }); toast({ type: 'success', title: decision === 'upheld' ? 'Report upheld (−50 points)' : 'Report dismissed' }); await reports.reload(true); }
    catch (e) { toast({ type: 'error', title: 'Couldn’t resolve', body: e instanceof ApiError ? e.message : '' }); }
  };
  const s = items.data?.stats;
  const open = reports.data?.reports.filter((r) => r.status === 'open').length ?? 0;
  return (
    <div className="container-page flex flex-col gap-6 py-8 md:py-12">
      <div><span className="inline-flex items-center gap-1.5 rounded-full bg-brass-soft px-2.5 py-1 t-label-s text-brass-text"><ShieldCheck className="size-3.5" aria-hidden />Staff view · {user?.staffDesk ?? 'Campus office'}</span>
        <h1 className="t-display-l mt-2">Items held at the office</h1><p className="text-ink-2">Log items handed in, verify owners in person, and keep a clear record.</p></div>
      {s && <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[[s.held, 'held right now', 'text-pine'], [s.awaitingDropOff, 'awaiting drop-off', 'text-brass-text'], [s.returnedThisMonth, 'returned this month', 'text-success'], [s.older30, 'older than 30 days', 'text-danger']].map(([n, l, c]) => (
          <div key={l as string} className="card rounded-[20px] p-5"><dd className={`t-display-l ${c}`}>{n as number}</dd><dt className="t-body-s text-ink-3">{l as string}</dt></div>))}
      </dl>}
      <div role="tablist" className="flex w-fit gap-1 rounded-full bg-muted p-1">
        <button role="tab" aria-selected={tab === 'items'} onClick={() => setTab('items')} className={`rounded-full px-4 py-2.5 t-label ${tab === 'items' ? 'bg-surface shadow-sm' : 'text-ink-2'}`}>Office items</button>
        <button role="tab" aria-selected={tab === 'reports'} onClick={() => setTab('reports')} className={`rounded-full px-4 py-2.5 t-label ${tab === 'reports' ? 'bg-surface shadow-sm' : 'text-ink-2'}`}>Reports{open ? ` · ${open} open` : ''}</button>
      </div>
      {tab === 'items' ? (items.loading && !items.data ? <Spinner /> : items.data?.items.length === 0 ? <div className="card"><EmptyState icon={<Archive className="size-8" />} title="No items at the office" body="When a finder chooses to leave an item with staff, it appears here." /></div> : (
        <div className="card overflow-hidden rounded-[20px]">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Items held at campus offices</caption>
            <thead className="hidden bg-subtle md:table-header-group"><tr className="t-label-s text-ink-3">{['Item', 'Found at', 'Handed in by', 'Received', 'Status', ''].map((h) => <th key={h} scope="col" className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{items.data?.items.map((it) => (
              <tr key={it.id} className="flex flex-col gap-2 border-t border-line p-4 md:table-row md:p-0">
                <td className="md:px-5 md:py-3.5"><span className="flex items-center gap-3"><img src={it.photoUrl} alt="" className="h-[42px] w-14 rounded-[8px] object-cover" /><span className="t-label">{it.title}<span className="block t-label-s text-ink-3">{it.desk}</span></span></span></td>
                <td className="t-body-s text-ink-2 md:px-5">{it.placeName}</td>
                <td className="t-body-s text-ink-2 md:px-5">{it.handedInBy}</td>
                <td className="t-body-s text-ink-2 md:px-5">{it.receivedAt ? foundLabel(it.receivedAt) : 'Not yet'}</td>
                <td className="md:px-5"><StatusPill status={it.status === 'available' ? (it.receivedAt ? 'office' : 'available') : it.status} />{it.verifiedClaimant && it.status === 'claimed' && <span className="mt-1 block t-label-s text-ink-3">Verified: {it.verifiedClaimant.split(' ')[0]}</span>}</td>
                <td className="md:px-5 md:text-right"><span className="inline-flex gap-2">
                  {it.status !== 'returned' && !it.receivedAt && <Button variant="secondary" icon={<PackageCheck className="size-5" aria-hidden />} onClick={() => act(`/api/staff/items/${it.id}/receive`, 'Marked as received')}>Mark received</Button>}
                  {it.status !== 'returned' && it.receivedAt && <Button onClick={() => setRet(it)} icon={<Check className="size-5" aria-hidden />}>Mark returned</Button>}
                  {it.status === 'returned' && <span className="t-label-s text-ink-3">Returned {it.returnedAt ? timeAgo(it.returnedAt) : ''}</span>}
                </span></td>
              </tr>))}</tbody>
          </table>
        </div>)) : (
        reports.loading && !reports.data ? <Spinner /> : reports.data?.reports.length === 0 ? <div className="card"><EmptyState icon={<Flag className="size-8" />} title="No reports" body="Reports from students about listings or chats appear here." /></div> : (
          <ul className="flex flex-col gap-3">{reports.data?.reports.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-center gap-4 rounded-[20px] p-5">
              <span className="flex size-10 items-center justify-center rounded-full bg-danger-bg"><Flag className="size-5 text-danger" aria-hidden /></span>
              <div className="min-w-0 flex-1"><p className="t-title">{r.reason}</p><p className="t-body-s text-ink-3">About {r.reportedName.split(' ')[0]}{r.itemTitle ? ` · ${r.itemTitle}` : ''} · {timeAgo(r.createdAt)}</p>{r.details && <p className="t-body-s text-ink-2">“{r.details}”</p>}</div>
              {r.status === 'open' ? <span className="flex gap-2"><Button variant="secondary" onClick={() => resolve(r.id, 'dismissed')}>Dismiss</Button><Button variant="danger" onClick={() => resolve(r.id, 'upheld')}>Uphold (−50)</Button></span>
                : <span className={`t-label ${r.status === 'upheld' ? 'text-danger' : 'text-ink-3'}`}>{r.status === 'upheld' ? 'Upheld' : 'Dismissed'}</span>}
            </li>))}</ul>))}
      <p className="flex gap-2.5 rounded-[14px] bg-pine-tint p-3.5 t-body-s text-pine"><Info className="size-[18px] shrink-0" aria-hidden />Staff see clear photos only for items in office custody. Before handing over, ask the claimant the item’s details or check their university ID.</p>
      <Dialog open={!!ret} onClose={() => setRet(null)} title="Hand over in person">
        {ret && <div className="flex flex-col gap-4"><h2 className="t-h2">Hand over “{ret.title}”?</h2>
          {ret.verifiedClaimant ? <Alert type="success" title={`${ret.verifiedClaimant.split(' ')[0]} verified online`}>Check their university ID matches before handing it over.</Alert>
            : <Alert type="warning" title="No one has verified online">Only hand it over after the person describes the private detail or shows proof. This is recorded.</Alert>}
          <p className="t-body-s text-ink-2">The finder ({ret.handedInBy.split(' ')[0]}) earns trust points and a story is created.</p>
          <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setRet(null)}>Cancel</Button><Button loading={busy} onClick={() => act(`/api/staff/items/${ret.id}/return`, 'Item returned')}>Confirm handover</Button></div></div>}
      </Dialog>
    </div>
  );
}
