import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Camera, Check, CheckCircle2, ChevronLeft, Droplet, Eye, EyeOff, Handshake, ImageOff, Info, KeyRound, Lock, MapPin, Plus, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useMeta } from '../lib/meta';
import { clearDraft, loadDraft, saveDraft, type Draft } from '../lib/draft';
import { toLocalInput } from '../lib/format';
import { CampusMap } from '../components/CampusMap';
import { Stepper, } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { SelectField, TextField, Checkbox } from '../components/ui/Field';
import { Alert, Spinner, useToast } from '../components/ui/Feedback';

const STEPS = ['Photo', 'Details', 'Location', 'Secret', 'Handover', 'Review'];
const TITLES = ['Add a photo', 'What did you find?', 'Where did you find it?', 'Set the lock', 'Pick a safe handover spot', 'Review and publish'];
const STRENGTHS = ['medium', 'strong', 'maximum'] as const;
const AVAIL = ['Today after 2 pm', 'Tomorrow morning', 'Weekdays only', 'Evenings'];
const COLOURS = new Set(['black', 'white', 'blue', 'red', 'green', 'grey', 'gray', 'yellow', 'pink', 'brown', 'silver', 'gold', 'purple', 'orange']);
const FIELD_STEP: Record<string, number> = { uploadId: 1, blurStrength: 1, category: 2, title: 2, foundAt: 2, placeId: 3, placeDetail: 3, question: 4, answer: 4, alternatives: 4, handoverSpot: 5, holdAtOffice: 5, availability: 5 };
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(the|a|an) /, '');

const blank = (): Draft => ({ step: 1, blurStrength: 'strong', checkedPhoto: false, category: '', title: '', foundAt: toLocalInput(new Date()), placeId: '', placeDetail: '', question: '', answer: '', alternatives: '', handoverSpot: '', holdAtOffice: false, availability: [] });

export default function Report() {
  const meta = useMeta();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => loadDraft() ?? blank());
  const [resumed] = useState(() => !!loadDraft()?.savedAt);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<{ title: string; body: string } | null>(null);
  const [photoBroken, setPhotoBroken] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [agree, setAgree] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const up = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  useEffect(() => { saveDraft(d); }, [d]);
  useEffect(() => { headRef.current?.focus(); }, [d.step]);
  const maxUpload = (meta?.limits.maxUploadMb ?? 8) * 1048576;
  const zoneName = meta?.zones.find((z) => z.id === d.placeId)?.name;
  const spot = meta?.handoverSpots.find((s) => s.id === d.handoverSpot);
  const catLabel = meta?.categories.find((c) => c.id === d.category)?.label;

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploadErr(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { setUploadErr({ title: `“${f.name}” can’t be used`, body: 'Use a JPG, PNG or WebP photo under 8 MB. On iPhone: Settings → Camera → Formats → Most Compatible.' }); return; }
    if (f.size > maxUpload) { setUploadErr({ title: 'That photo is over 8 MB', body: 'Try a smaller photo, or take a new one with the camera button.' }); return; }
    const form = new FormData(); form.append('photo', f);
    setUploading(true);
    try {
      const r = await api<{ uploadId: string; previews: Record<string, string>; originalUrl: string }>('/api/uploads', { method: 'POST', form });
      setPhotoBroken(false);
      up({ uploadId: r.uploadId, previews: r.previews, originalUrl: r.originalUrl, checkedPhoto: false });
    } catch (e) {
      setUploadErr({ title: 'Upload failed', body: e instanceof ApiError ? e.message : 'Please try again.' });
    } finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; if (camRef.current) camRef.current.value = ''; }
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); void onFile(e.dataTransfer.files[0]); };

  const strength = useMemo(() => {
    const a = norm(d.answer); if (!a) return null;
    const inTitle = ` ${norm(d.title)} `.includes(` ${a} `); const inQ = ` ${norm(d.question)} `.includes(` ${a} `);
    if (inTitle || inQ) return { tone: 'error' as const, title: 'This gives the answer away', body: inTitle ? 'Your description already contains the answer — change one of them.' : 'The question contains its own answer.' };
    if (a.length < 2) return { tone: 'error' as const, title: 'Too short', body: 'Answers need at least 2 characters.' };
    if (COLOURS.has(a) || /^(yes|no|\d)$/.test(a)) return { tone: 'warning' as const, title: 'Easy to guess', body: 'Single colours or numbers can be guessed in 3 tries. Ask about something more specific.' };
    if (a.split(' ').length > 4) return { tone: 'warning' as const, title: 'Long answers are hard to match', body: 'Owners rarely type long phrases exactly — keep it to 1–3 words and add alternatives.' };
    return { tone: 'success' as const, title: 'Strong question', body: 'Not part of the description and hard to guess. Make sure it isn’t visible in the frosted photo.' };
  }, [d.answer, d.title, d.question]);

  function validate(step: number) {
    const e: Record<string, string> = {};
    if (step === 1) { if (!d.uploadId || photoBroken) e.photo = 'Add a photo first.'; else if (!d.checkedPhoto) e.checkedPhoto = 'Confirm that nothing personal is readable.'; }
    if (step === 2) {
      if (!d.category) e.category = 'Choose a category.';
      if (d.title.trim().length < 3) e.title = 'Describe it in at least 3 characters.';
      const t = new Date(d.foundAt).getTime();
      if (!d.foundAt || Number.isNaN(t)) e.foundAt = 'Choose when you found it.'; else if (t > Date.now() + 5 * 60_000) e.foundAt = 'That time is in the future.';
    }
    if (step === 3 && !d.placeId) e.placeId = 'Tap the building where you found it.';
    if (step === 4) {
      if (d.question.trim().length < 8) e.question = 'Write a question — or tap a suggestion.';
      const a = norm(d.answer);
      if (a.length < 2 || a.length > 40) e.answer = 'Answers need 2–40 characters.';
      else if (strength?.tone === 'error') e.answer = strength.body;
    }
    if (step === 5 && !d.handoverSpot) e.handoverSpot = 'Choose a handover spot.';
    if (step === 6 && !agree) e.agree = 'Please confirm before publishing.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }
  const next = () => { if (validate(d.step)) up({ step: Math.min(6, d.step + 1) }); };
  const back = () => { setErrors({}); up({ step: Math.max(1, d.step - 1) }); };
  const goto = (s: number) => { setErrors({}); up({ step: s }); };

  async function publish() {
    for (let s = 1; s <= 6; s++) if (!validate(s)) { if (s < 6) up({ step: s }); return; }
    setPublishing(true);
    try {
      const alts = d.alternatives.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 3);
      const r = await api<{ id: string }>('/api/items', { method: 'POST', body: {
        uploadId: d.uploadId, blurStrength: d.blurStrength, category: d.category, title: d.title.trim(), placeId: d.placeId, placeDetail: d.placeDetail.trim() || undefined,
        mapX: d.mapX, mapY: d.mapY, foundAt: new Date(d.foundAt).toISOString(), question: d.question.trim(), answer: d.answer, alternatives: alts,
        handoverSpot: d.handoverSpot, holdAtOffice: d.holdAtOffice && !!spot?.canHold, availability: d.availability.join(', ') || undefined } });
      clearDraft();
      toast({ type: 'success', title: 'Report published', body: 'Your item is now on the shelf — frosted.' });
      nav(`/report/done/${r.id}`, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) {
        setErrors(e.fields);
        const first = Math.min(...Object.keys(e.fields).map((k) => FIELD_STEP[k] ?? 6));
        if (e.fields.uploadId) up({ uploadId: undefined, previews: undefined, originalUrl: undefined });
        up({ step: first });
      } else toast({ type: 'error', title: 'Couldn’t publish', body: e instanceof ApiError ? e.message : 'Please try again — your draft is saved.' });
    } finally { setPublishing(false); }
  }

  const quick = (label: string) => {
    const n = new Date(); const t = new Date(n);
    if (label === 'This morning') t.setHours(9, 0, 0, 0);
    if (label === 'This afternoon') t.setHours(14, 0, 0, 0);
    if (label === 'Yesterday') { t.setDate(t.getDate() - 1); t.setHours(13, 0, 0, 0); }
    return t > n ? null : toLocalInput(t);
  };

  if (!meta) return <div className="container-page py-16"><Spinner /></div>;
  const previewUrl = d.previews?.[d.blurStrength];

  return (
    <div className="container-page flex flex-col gap-6 py-6 md:py-10">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 basis-full sm:basis-auto sm:flex-1"><p className="t-overline text-brass-text">Report a found item</p><h1 ref={headRef} tabIndex={-1} className="t-display-l outline-none">{TITLES[d.step - 1]}</h1></div>
        <span className="flex flex-1 items-center gap-1.5 t-label-s text-ink-3 sm:flex-none"><CheckCircle2 className="size-4 text-success" aria-hidden />Draft saved on this device</span>
        <Button variant="ghost" onClick={() => nav('/my-items')}>Save &amp; exit</Button>
      </div>
      <Stepper current={d.step} steps={STEPS} />
      {resumed && d.step > 1 && d.step <= 6 && (
        <Alert type="info" title="Picked up where you left off">For your security the secret answer isn’t stored on this device — you’ll re-enter it at step 4. <button className="underline" onClick={() => { clearDraft(); setD(blank()); }}>Start over</button></Alert>
      )}
      <div className="grid gap-8 lg:grid-cols-[780px_1fr]">
        <section className="card flex flex-col gap-6 rounded-[24px] p-5 shadow-sm md:p-8" aria-labelledby="step-title">
          <h2 id="step-title" className="sr-only">Step {d.step}: {STEPS[d.step - 1]}</h2>

          {d.step === 1 && (<>
            <p className="t-body-l text-ink-2">{d.uploadId && !photoBroken ? 'Only you see the clear photo. Everyone else sees the frosted version until the owner answers correctly.' : 'Take a clear photo of the whole item. We’ll frost it automatically before anyone else sees it.'}</p>
            {uploadErr && <Alert type="error" title={uploadErr.title}>{uploadErr.body}</Alert>}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />
            {(!d.uploadId || photoBroken) ? (
              <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
                className={`flex min-h-[340px] flex-col items-center justify-center gap-4 rounded-[20px] border-2 border-dashed p-8 text-center ${uploadErr ? 'border-danger bg-danger-bg' : drag ? 'border-pine bg-pine-tint' : 'border-line-strong bg-subtle'}`}>
                {uploading ? <Spinner label="Frosting your photo…" /> : (<>
                  <span className="flex size-[72px] items-center justify-center rounded-full bg-surface">{uploadErr || photoBroken ? <ImageOff className="size-8 text-danger" aria-hidden /> : <Camera className="size-8 text-pine" aria-hidden />}</span>
                  <p className="t-h3">{photoBroken ? 'Your saved photo expired — add it again' : uploadErr ? 'Try another photo' : 'Take a photo or drop one here'}</p>
                  <p className="t-body-s text-ink-3">JPG, PNG or WebP · up to 8 MB</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <Button icon={<Camera className="size-5" aria-hidden />} onClick={() => camRef.current?.click()}>Use camera</Button>
                    <Button variant="secondary" icon={<Upload className="size-5" aria-hidden />} onClick={() => fileRef.current?.click()}>Upload from device</Button>
                  </div>
                  {errors.photo && <p className="t-body-s text-danger">{errors.photo}</p>}
                </>)}
              </div>
            ) : (<>
              <div className="grid gap-4 sm:grid-cols-2">
                <figure className="flex flex-col gap-2"><figcaption className="flex items-center gap-1.5 t-label text-ink-2"><Eye className="size-4" aria-hidden />Only you</figcaption>
                  <img src={d.originalUrl} alt="What you found, unblurred (only you can see this)" onError={() => setPhotoBroken(true)} className="aspect-[4/3] w-full rounded-[16px] bg-muted object-cover" /></figure>
                <figure className="flex flex-col gap-2"><figcaption className="flex items-center gap-1.5 t-label text-ink-2"><EyeOff className="size-4" aria-hidden />Everyone else</figcaption>
                  <div className="relative overflow-hidden rounded-[16px] bg-muted"><img key={previewUrl} src={previewUrl} alt={`Frosted preview, ${d.blurStrength} strength`} className="aspect-[4/3] w-full scale-110 object-cover" />
                    <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 t-label-s text-pine"><Lock className="size-4" aria-hidden />Protected</span></div></figure>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2"><Droplet className="size-[18px] text-pine" aria-hidden /><label htmlFor="frost" className="t-title flex-1">Frost strength</label><span className="t-label text-pine capitalize">{d.blurStrength}{d.blurStrength === 'strong' ? ' (recommended)' : ''}</span></div>
                <input id="frost" type="range" min={0} max={2} step={1} value={STRENGTHS.indexOf(d.blurStrength)} aria-valuetext={d.blurStrength}
                  onChange={(e) => up({ blurStrength: STRENGTHS[Number(e.target.value)] })} className="h-2 w-full cursor-pointer accent-[var(--color-pine)]" />
                <div className="flex justify-between t-label-s text-ink-3"><span>Medium</span><span>Strong</span><span>Maximum</span></div>
                <p className="t-body-s text-ink-3">If the owner couldn’t recognise anything, lower it one step. If text or faces are readable, raise it.</p>
              </div>
              <div><Checkbox checked={d.checkedPhoto} onChange={(v) => up({ checkedPhoto: v })} label="I checked that no names, numbers or faces are readable" />{errors.checkedPhoto && <p className="t-body-s text-danger">{errors.checkedPhoto}</p>}</div>
              <div className="flex flex-wrap gap-3"><Button variant="secondary" icon={<Camera className="size-5" aria-hidden />} onClick={() => camRef.current?.click()} loading={uploading}>Retake</Button><Button variant="ghost" icon={<Upload className="size-5" aria-hidden />} onClick={() => fileRef.current?.click()}>Choose another</Button></div>
            </>)}
          </>)}

          {d.step === 2 && (<>
            <p className="t-body-l text-ink-2">Keep the description general. The detail only the owner knows becomes your secret question.</p>
            <SelectField label="Category" value={d.category} onChange={(e) => up({ category: e.target.value })} error={errors.category}>
              <option value="">Choose a category…</option>{meta.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </SelectField>
            <TextField label="Short description" icon={<Info className="size-5" />} value={d.title} maxLength={60} onChange={(e) => up({ title: e.target.value })} placeholder="e.g. Key ring with teal fob" error={errors.title} helper="Describe it generally — don’t mention the detail you’ll ask about." />
            <TextField label="When did you find it?" type="datetime-local" value={d.foundAt} max={toLocalInput(new Date())} onChange={(e) => up({ foundAt: e.target.value })} error={errors.foundAt} />
            <div className="flex flex-wrap items-center gap-2"><span className="t-label-s text-ink-3">Quick pick:</span>
              {['Just now', 'This morning', 'This afternoon', 'Yesterday'].map((l) => { const v = quick(l); return <Chip key={l} disabled={!v} selected={!!v && v === d.foundAt} onClick={() => v && up({ foundAt: v })}>{l}</Chip>; })}</div>
          </>)}

          {d.step === 3 && (<>
            <p className="t-body-l text-ink-2">Tap the building where you found it. Owners filter the shelf by place.</p>
            <CampusMap selected={d.placeId} pin={d.placeId && d.mapX != null ? { x: d.mapX, y: d.mapY!, label: zoneName } : null} onPick={(id, x, y) => up({ placeId: id, mapX: x, mapY: y })} />
            {errors.placeId && <p className="flex items-center gap-1.5 t-body-s text-danger" role="alert">{errors.placeId}</p>}
            <fieldset><legend className="mb-2 t-label text-ink-2">Or pick from the list</legend>
              <div className="flex flex-wrap gap-2">{meta.zones.map((z) => <Chip key={z.id} selected={d.placeId === z.id} onClick={() => up({ placeId: z.id, mapX: z.x + z.w / 2, mapY: z.y + z.h / 2 })}>{z.name}</Chip>)}</div></fieldset>
            <TextField label="Exact spot (optional)" icon={<MapPin className="size-5" />} value={d.placeDetail} maxLength={80} onChange={(e) => up({ placeDetail: e.target.value })} placeholder="e.g. 2nd floor reading area" helper="Shown on the listing. Skip anything that identifies the owner." error={errors.placeDetail} />
          </>)}

          {d.step === 4 && (<>
            <p className="t-body-l text-ink-2">Ask about something only the owner would know — and that isn’t visible in the frosted photo.</p>
            <fieldset><legend className="mb-2 t-label text-ink-2">Suggested for {catLabel ?? 'this item'}</legend>
              <div className="flex flex-wrap gap-2">{(meta.suggestedQuestions[d.category] ?? meta.suggestedQuestions.other ?? []).map((q) => <Chip key={q} selected={d.question === q} onClick={() => up({ question: q })}>{q}</Chip>)}</div></fieldset>
            <TextField label="Your question" icon={<KeyRound className="size-5" />} value={d.question} maxLength={140} onChange={(e) => up({ question: e.target.value })} error={errors.question} helper="Everyone can read the question." />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Correct answer" icon={<Lock className="size-5" />} value={d.answer} maxLength={60} autoComplete="off" onChange={(e) => up({ answer: e.target.value })} error={errors.answer} helper="Hashed on our server — nobody can read it." />
              <TextField label="Also accept (optional)" icon={<Plus className="size-5" />} value={d.alternatives} maxLength={120} autoComplete="off" onChange={(e) => up({ alternatives: e.target.value })} error={errors.alternatives} helper="Up to 3, comma-separated (e.g. star, yellow star)." />
            </div>
            {strength && <Alert type={strength.tone} title={strength.title}>{strength.body}</Alert>}
          </>)}

          {d.step === 5 && (<>
            <p className="t-body-l text-ink-2">Choose a staffed, public place on campus. It appears on the listing so owners know where to go.</p>
            <fieldset className="flex flex-col gap-3"><legend className="sr-only">Handover spot</legend>
              {meta.handoverSpots.map((s, i) => { const on = d.handoverSpot === s.id; return (
                <label key={s.id} className={`flex cursor-pointer items-center gap-3.5 rounded-[16px] p-4 ${on ? 'border-2 border-pine bg-pine-tint' : 'border border-line bg-surface hover:bg-subtle'}`}>
                  <input type="radio" name="spot" className="size-5 accent-[var(--color-pine)]" checked={on} onChange={() => up({ handoverSpot: s.id, holdAtOffice: s.canHold ? d.holdAtOffice : false })} />
                  <span className={`flex size-10 items-center justify-center rounded-[12px] ${on ? 'bg-surface' : 'bg-muted'}`}>{s.canHold ? <ShieldCheck className="size-5 text-pine" aria-hidden /> : <Building2 className="size-5 text-pine" aria-hidden />}</span>
                  <span className="min-w-0 flex-1"><span className="block t-title">{s.name}</span><span className="block t-body-s text-ink-3">{s.hours}</span></span>
                  {i === 0 && <span className="rounded-full bg-pine-soft px-2.5 py-1 t-label-s text-pine">Recommended</span>}
                  {s.canHold && i !== 0 && <span className="rounded-full bg-brass-soft px-2.5 py-1 t-label-s text-brass-text">Can hold items</span>}
                </label>); })}
            </fieldset>
            {errors.handoverSpot && <p className="t-body-s text-danger" role="alert">{errors.handoverSpot}</p>}
            {spot?.canHold && <div className="rounded-[14px] bg-brass-soft p-4"><Checkbox checked={d.holdAtOffice} onChange={(v) => up({ holdAtOffice: v })} label={<span><strong className="font-semibold">Busy? Leave it at this office.</strong> Staff hold it and hand it over once the owner proves it’s theirs.</span>} /></div>}
            <fieldset><legend className="mb-2 t-label text-ink-2">When can you meet? (optional)</legend>
              <div className="flex flex-wrap gap-2">{AVAIL.map((a) => <Chip key={a} selected={d.availability.includes(a)} onClick={() => up({ availability: d.availability.includes(a) ? d.availability.filter((x) => x !== a) : [...d.availability, a] })}>{a}</Chip>)}</div></fieldset>
          </>)}

          {d.step === 6 && (<>
            <p className="t-body-l text-ink-2">Check everything once. After publishing, the answer can’t be viewed — only replaced.</p>
            <ul className="overflow-hidden rounded-[16px] border border-line">
              {([['Photo', `Frosted · ${d.blurStrength}`, Droplet, 1], ['Item', `${catLabel ?? '—'} · ${d.title || '—'}`, Info, 2], ['Found', `${zoneName ?? '—'}${d.placeDetail ? ` · ${d.placeDetail}` : ''} · ${d.foundAt ? new Date(d.foundAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}`, MapPin, 3], ['Secret question', d.question || '—', KeyRound, 4], ['Answer', d.answer ? `${'•'.repeat(Math.min(12, d.answer.length))}${d.alternatives.trim() ? ` (+${d.alternatives.split(',').filter((x) => x.trim()).length} alternative)` : ''}` : 'Not set — re-enter it', Lock, 4], ['Handover', `${spot?.name ?? '—'}${d.holdAtOffice && spot?.canHold ? ' · staff will hold it' : ''}${d.availability.length ? ` · ${d.availability.join(', ')}` : ''}`, Handshake, 5]] as const).map(([l, v, I, s]) => (
                <li key={l} className="flex items-center gap-3.5 border-b border-line bg-surface p-4 last:border-b-0">
                  <I className="size-5 shrink-0 text-brass-text" aria-hidden /><span className="w-[120px] shrink-0 t-label text-ink-3 md:w-[150px]">{l}</span><span className={`min-w-0 flex-1 ${v.startsWith('Not set') ? 'text-danger' : ''}`}>{v}</span>
                  <button className="t-label text-pine hover:underline" onClick={() => goto(s)}>Edit<span className="sr-only"> {l}</span></button>
                </li>))}
            </ul>
            <div><Checkbox checked={agree} onChange={setAgree} label="I’ll keep the item safe and hand it over only after the owner is verified." />{errors.agree && <p className="t-body-s text-danger">{errors.agree}</p>}</div>
          </>)}

          <div className="flex items-center gap-3 border-t border-line pt-5">
            {d.step > 1 && <Button variant="secondary" icon={<ChevronLeft className="size-5" aria-hidden />} onClick={back}>Back</Button>}
            <span className="flex-1" />
            <span className="hidden t-label-s text-ink-3 sm:inline">Step {d.step} of 6</span>
            {d.step < 6 ? <Button icon={<ArrowRight className="size-5" aria-hidden />} onClick={next} disabled={uploading}>{d.step === 1 && d.uploadId ? 'Looks good' : 'Continue'}</Button>
              : <Button icon={<Check className="size-5" aria-hidden />} loading={publishing} loadingText="Publishing…" onClick={publish}>Publish to shelf</Button>}
          </div>
        </section>

        <aside className="hidden flex-col gap-4 lg:flex">
          <div className="card flex flex-col gap-3 rounded-[20px] bg-subtle p-5">
            <p className="flex items-center gap-2 t-label text-ink-3"><Eye className="size-4" aria-hidden />How others will see it</p>
            <div className="card overflow-hidden">
              <div className="relative aspect-[10/7] overflow-hidden bg-muted">{previewUrl && !photoBroken ? <img src={previewUrl} alt="" className="size-full scale-110 object-cover" /> : null}
                <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 t-label-s text-pine"><Lock className="size-4" aria-hidden />Protected · answer to reveal</span></div>
              <div className="flex flex-col gap-2 p-4">
                <div className="flex justify-between"><span className="t-overline text-brass-text">{catLabel ?? 'Category'}</span><span className="t-label-s text-ink-3">{d.foundAt ? 'Found ' + new Date(d.foundAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }) : 'Time not set'}</span></div>
                <p className="t-title">{d.title || 'Untitled item'}</p>
                <p className="flex items-center gap-1.5 t-body-s text-ink-2"><MapPin className="size-4 text-ink-3" aria-hidden />{zoneName ? `${zoneName}${d.placeDetail ? ` · ${d.placeDetail}` : ''}` : 'Place not set'}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-[20px] bg-pine-tint p-5">
            <p className="flex items-center gap-2 t-title text-pine"><Sparkles className="size-[18px]" aria-hidden />Tips</p>
            {[['Photograph the whole item on a plain surface.', 'Don’t zoom in on the detail you’ll ask about.', 'Names and ID numbers are frosted too — but avoid them.'],
              ['Good: “Key ring with teal fob”.', 'Avoid: “Keys with a yellow star sticker” — that gives the answer away.', 'Rough time is fine — owners filter by day.'],
              ['Pick the closest building — exact rooms are optional.', 'Owners see the pin, not your location history.', 'No GPS needed: the campus map works offline.'],
              ['Ask about a detail, not the item type.', 'One or two-word answers work best.', 'Add other accepted spellings (e.g. “grey”, “gray”).'],
              ['Staffed desks are safest for both of you.', 'Busy right now? Leave it at an office that can hold items.'],
              ['Owners get 3 tries, then a 30-minute lock.', 'You’ll be notified when someone verifies.']][d.step - 1].map((t) => (
              <p key={t} className="flex gap-2 t-body-s text-ink-2"><Check className="mt-0.5 size-4 shrink-0 text-pine" aria-hidden />{t}</p>))}
          </div>
        </aside>
      </div>
    </div>
  );
}
