import { useState } from 'react';
import { Flag } from 'lucide-react';
import { useMeta } from '../lib/meta';
import { api, ApiError } from '../lib/api';
import { Dialog, Alert, useToast } from './ui/Feedback';
import { Button } from './ui/Button';
import { TextArea, Checkbox } from './ui/Field';

/** D6 · Report (and optionally block) a user. Context is a shared conversation or an item listing. */
export function ReportDialog({ open, onClose, name, conversationId, itemId, onDone }: { open: boolean; onClose: () => void; name: string; conversationId?: string; itemId?: string; onDone?: (blocked: boolean) => void }) {
  const meta = useMeta();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(!!conversationId);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    if (!reason) { setErr('Choose a reason.'); return; }
    setBusy(true); setErr('');
    try {
      await api('/api/safety/reports', { method: 'POST', body: { conversationId, itemId, reason, details: details || undefined, block: conversationId ? block : false } });
      toast({ type: 'success', title: 'Report sent', body: block && conversationId ? `Staff will review it. ${name} can no longer message you.` : 'Campus staff will review it.' });
      onDone?.(block && !!conversationId); onClose();
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Could not send the report.'); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title={`Report ${name}`} labelledBy="report-title" size="lg">
      <div className="flex flex-col gap-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-danger-bg"><Flag className="size-[22px] text-danger" aria-hidden /></span>
        <div><h2 id="report-title" className="t-h2">Report {name}?</h2><p className="text-ink-2">Campus staff review every report. {name} won’t see who reported them.</p></div>
        {err && <Alert type="error" title={err} />}
        <fieldset className="flex flex-col gap-2"><legend className="sr-only">Reason</legend>
          {meta?.reportReasons.map((r) => (
            <label key={r.id} className={`flex cursor-pointer items-center gap-3 rounded-[12px] border p-3 ${reason === r.id ? 'border-2 border-danger bg-danger-bg' : 'border-line bg-surface'}`}>
              <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="size-5 accent-[var(--color-danger)]" />{r.label}
            </label>))}
        </fieldset>
        <TextArea label="Details (optional)" placeholder={conversationId ? 'What happened? Staff can read this chat.' : 'What’s wrong with this listing?'} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} />
        {conversationId && <Checkbox tone="danger" checked={block} onChange={setBlock} label={`Also block ${name} — they can’t message me again`} />}
        <div className="flex justify-end gap-3"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" icon={<Flag className="size-5" aria-hidden />} loading={busy} onClick={submit}>Send report</Button></div>
      </div>
    </Dialog>
  );
}
