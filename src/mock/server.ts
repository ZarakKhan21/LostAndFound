/**
 * Demo backend that runs entirely in the browser. It implements the same
 * endpoints, rules and error codes the app expects, using the localStorage DB.
 *
 * ⚠ Frontend-only build: because everything runs on the user's device, the
 * secret-answer and photo protections here are a faithful SIMULATION of the
 * server rules, not real security. See README → "Frontend-only demo".
 */
import { MockError, conflict, forbidden, invalid, notFound } from './errors';
import { checkAnswer, ensureSeeded, getDb, hashAnswers, hashPassword, resetDb, saveDb, sha, uuid, type DB, type Item, type Message, type Story, type User } from './db';
import { CATEGORIES, FAST_RETURN_MINUTES, HANDOVER_SPOTS, LEVELS, LOCK_MINUTES, MAX_ATTEMPTS, MAX_UPLOAD_MB, REPORT_REASONS, RULES, SUGGESTED_QUESTIONS, ZONES, categoryOf, humanDuration, levelFor, normalizeAnswer, spotName, zoneName, type RuleKey } from './reference';
import { frostFile } from './image';

type Req = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown>; form?: FormData };
const now = () => new Date().toISOString();
const TZ = 'Asia/Karachi';

/* ----------------------------------------------------------------- helpers */
function me(d: DB, required = true): User | null {
  const u = d.users.find((x) => x.id === d.sessionUserId) ?? null;
  if (!u && required) throw new MockError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  return u;
}
const meReq = (d: DB) => me(d)!;
const points = (d: DB, userId: string) => d.ledger.filter((l) => l.userId === userId).reduce((a, l) => a + l.delta, 0);
const firstName = (d: DB, id: string | null) => (d.users.find((u) => u.id === id)?.name ?? 'Someone').split(' ')[0]!;
const blocked = (d: DB, a: string, b: string) => d.blocks.some((x) => (x.blockerId === a && x.blockedId === b) || (x.blockerId === b && x.blockedId === a));
function notify(d: DB, userId: string, type: string, title: string, body: string, link?: string) {
  d.notifications.push({ id: d.seq++, userId, type, title, body, link: link ?? null, readAt: null, createdAt: now() });
}
function award(d: DB, userId: string, rule: RuleKey, ref: string) {
  if (d.ledger.some((l) => l.userId === userId && l.reason === rule && l.ref === ref)) return 0;
  d.ledger.push({ userId, delta: RULES[rule].delta, reason: rule, ref, at: now() });
  return RULES[rule].delta;
}
const str = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, ' ').trim() : ''); // eslint-disable-line no-control-regex
function text(fields: Record<string, string>, v: unknown, key: string, label: string, min: number, max: number, optional = false) {
  const s = str(v);
  if (optional && !s) return '';
  if (s.length < min) fields[key] = `${label} needs at least ${min} characters.`;
  else if (s.length > max) fields[key] = `${label} can be at most ${max} characters.`;
  return s;
}
const validAnswer = (a: unknown) => { const n = normalizeAnswer(String(a ?? '')); return n.length >= 2 && n.length <= 40; };

function serializeItem(d: DB, i: Item) {
  const p = points(d, i.finderId);
  return {
    id: i.id, category: i.category, categoryLabel: categoryOf(i.category).label, title: i.title,
    place: { id: i.placeId, name: zoneName(i.placeId), detail: i.placeDetail, x: i.mapX, y: i.mapY },
    foundAt: i.foundAt, createdAt: i.createdAt, returnedAt: i.returnedAt, question: i.question,
    handover: { spotId: i.handoverSpot, spotName: spotName(i.handoverSpot), availability: i.availability, holdAtOffice: i.holdAtOffice, officeReceivedAt: i.officeReceivedAt },
    imageUrl: i.publicImage, status: i.status, finder: { firstName: firstName(d, i.finderId), points: p, ...levelFor(p) },
  };
}
function serializeStory(d: DB, s: Story, viewer: User | null) {
  const p = points(d, s.finderId);
  return {
    id: s.id, headline: s.headline, category: s.category, categoryLabel: categoryOf(s.category).label, foundPlace: s.foundPlace, handoverSpot: s.handoverSpot,
    durationMinutes: s.durationMinutes, pointsAwarded: s.pointsAwarded, thankNote: s.thankNote, thanksCount: s.thanksCount, createdAt: s.createdAt,
    finder: { firstName: firstName(d, s.finderId), points: p, ...levelFor(p) },
    viewer: { isOwner: !!viewer && viewer.id === s.ownerId, isFinder: !!viewer && viewer.id === s.finderId, thanked: !!viewer && d.storyThanks.some((t) => t.storyId === s.id && t.userId === viewer.id) },
  };
}
function serializeMessage(m: Message, myId: string) {
  return {
    id: m.id, kind: m.kind, body: m.body, createdAt: m.createdAt, from: m.kind === 'system' ? 'system' : m.senderId === myId ? 'me' : 'them',
    proposal: m.kind === 'proposal' ? { spotId: m.proposalSpot, spotName: spotName(m.proposalSpot ?? ''), time: m.proposalTime, status: m.proposalStatus } : undefined,
  };
}
const canSeeOriginal = (u: User | null, i: Item) => !!u && (u.id === i.finderId || u.id === i.claimantId || (u.role === 'staff' && i.holdAtOffice));
const itemById = (d: DB, id: string) => d.items.find((i) => i.id === id);
const convOf = (d: DB, id: string, u: User) => { const c = d.conversations.find((x) => x.id === id); if (!c || (c.finderId !== u.id && c.ownerId !== u.id)) throw notFound('Conversation not found.'); return c; };

function completeReturn(d: DB, it: Item, via: 'handover' | 'office') {
  it.status = 'returned'; it.returnedAt = now(); it.returnedVia = via;
  const minutes = Math.max(1, Math.round((Date.now() - new Date(it.createdAt).getTime()) / 60_000));
  let pts = award(d, it.finderId, 'RETURNED', it.id);
  if (minutes < FAST_RETURN_MINUTES) pts += award(d, it.finderId, 'FAST_RETURN', it.id);
  let story = d.stories.find((s) => s.itemId === it.id);
  if (!story) {
    story = { id: uuid(), itemId: it.id, finderId: it.finderId, ownerId: it.claimantId, headline: `${categoryOf(it.category).noun} found at the ${zoneName(it.placeId)}, home in ${humanDuration(minutes)}.`, category: it.category, foundPlace: zoneName(it.placeId), handoverSpot: spotName(it.handoverSpot), durationMinutes: minutes, pointsAwarded: pts, thankNote: null, thanksCount: 0, createdAt: now() };
    d.stories.push(story);
  }
  const conv = d.conversations.find((c) => c.itemId === it.id);
  if (conv) d.messages.push({ id: d.seq++, convId: conv.id, senderId: null, kind: 'system', body: 'Both confirmed — the item is returned. A story was created.', proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: now() });
  notify(d, it.finderId, 'points', `+${pts} trust points`, `${it.title} returned. Thank you!`, `/stories/${story.id}`);
  if (it.claimantId) notify(d, it.claimantId, 'returned', 'Returned — nice one', `${it.title} is back with you. Add a thank-you note to the story.`, `/stories/${story.id}`);
  return { storyId: story.id, points: pts };
}

/* ----------------------------------------------------------------- router */
type Handler = (d: DB, r: Req, p: string[]) => Promise<unknown> | unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, h: Handler) => routes.push([method, new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`), h]);

on('GET', '/api/health', () => ({ ok: true, mode: 'frontend-demo' }));

on('GET', '/api/meta', () => ({
  categories: CATEGORIES, zones: ZONES, handoverSpots: HANDOVER_SPOTS, suggestedQuestions: SUGGESTED_QUESTIONS, reportReasons: REPORT_REASONS,
  trust: { rules: Object.entries(RULES).map(([key, v]) => ({ key, ...v })), levels: LEVELS, fastReturnMinutes: FAST_RETURN_MINUTES },
  limits: { maxAttempts: MAX_ATTEMPTS, lockMinutes: LOCK_MINUTES, maxUploadMb: MAX_UPLOAD_MB },
}));

/* auth */
on('POST', '/api/auth/register', async (d, r) => {
  const f: Record<string, string> = {};
  const name = text(f, r.body.name, 'name', 'Name', 2, 60);
  const email = str(r.body.email).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) f.email = 'Enter a valid email address.';
  const pw = String(r.body.password ?? '');
  if (pw.length < 10) f.password = 'Use at least 10 characters.';
  if (Object.keys(f).length) throw invalid('Some fields need fixing.', f);
  if (d.users.some((u) => u.email === email)) throw new MockError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', { fields: { email: 'This email already has an account — sign in instead.' } });
  const h = await hashPassword(pw);
  const u: User = { id: uuid(), email, name, pwSalt: h.salt, pwHash: h.hash, role: 'student', staffDesk: null, createdAt: now() };
  d.users.push(u); d.sessionUserId = u.id;
  return { ok: true };
});
on('POST', '/api/auth/login', async (d, r) => {
  const email = str(r.body.email).toLowerCase();
  const u = d.users.find((x) => x.email === email);
  if (!u || (await sha(`${u.pwSalt}:${String(r.body.password ?? '')}`)) !== u.pwHash) throw new MockError(401, 'BAD_CREDENTIALS', 'That email and password don’t match.');
  d.sessionUserId = u.id;
  return { ok: true };
});
on('POST', '/api/auth/logout', (d) => { d.sessionUserId = null; return { ok: true }; });

/* me */
on('GET', '/api/me', (d) => {
  const u = me(d, false); if (!u) return { user: null };
  const p = points(d, u.id);
  return { user: { id: u.id, name: u.name, firstName: u.name.split(' ')[0], email: u.email, role: u.role, staffDesk: u.staffDesk, createdAt: u.createdAt, points: p, ...levelFor(p), unreadNotifications: d.notifications.filter((n) => n.userId === u.id && !n.readAt).length } };
});
on('GET', '/api/me/profile', (d) => {
  const u = meReq(d);
  const mine = d.stories.filter((s) => s.finderId === u.id);
  const returned = d.items.filter((i) => i.finderId === u.id && i.status === 'returned').length;
  const has = (r: string) => d.ledger.some((l) => l.userId === u.id && l.reason === r);
  return {
    stats: { returned, recovered: d.items.filter((i) => i.claimantId === u.id && i.status === 'returned').length, avgReturnMinutes: mine.length ? Math.round(mine.reduce((a, s) => a + s.durationMinutes, 0) / mine.length) : null, reported: d.items.filter((i) => i.finderId === u.id).length },
    ledger: d.ledger.filter((l) => l.userId === u.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20).map((l) => ({ delta: l.delta, reason: l.reason, created_at: l.at })),
    medals: [{ id: 'first', label: 'First return', earned: returned >= 1 }, { id: 'speedy', label: 'Speedy (< 3 h)', earned: has('FAST_RETURN') }, { id: 'three', label: 'Three returns', earned: returned >= 3 }, { id: 'thanked', label: 'Thanked by an owner', earned: has('THANK_NOTE') }, { id: 'guardian', label: 'Guardian', earned: points(d, u.id) >= 150 }],
  };
});
on('GET', '/api/me/items', (d, r) => {
  const u = meReq(d); const tab = r.query.get('tab') === 'claimed' ? 'claimed' : 'reported';
  return { items: d.items.filter((i) => (tab === 'reported' ? i.finderId : i.claimantId) === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((i) => ({
    id: i.id, title: i.title, status: i.status, categoryLabel: categoryOf(i.category).label, placeName: zoneName(i.placeId), spotName: spotName(i.handoverSpot),
    createdAt: i.createdAt, returnedAt: i.returnedAt, verifiedAt: i.verifiedAt, holdAtOffice: i.holdAtOffice,
    wrongAnswers: tab === 'reported' ? d.attemptLog.filter((a) => a.itemId === i.id && !a.success).length : undefined,
    conversationId: d.conversations.find((c) => c.itemId === i.id)?.id ?? null, storyId: d.stories.find((s) => s.itemId === i.id)?.id ?? null, photoUrl: i.originalImage,
  })) };
});
on('GET', '/api/me/notifications', (d) => {
  const u = meReq(d);
  return { notifications: d.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id).slice(0, 100).map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, read: !!n.readAt, createdAt: n.createdAt })) };
});
on('POST', '/api/me/notifications/read-all', (d) => { const u = meReq(d); d.notifications.forEach((n) => { if (n.userId === u.id && !n.readAt) n.readAt = now(); }); return { ok: true }; });
on('POST', '/api/me/notifications/:id/read', (d, _r, [id]) => { const u = meReq(d); const n = d.notifications.find((x) => x.id === Number(id) && x.userId === u.id); if (!n) throw notFound(); n.readAt ??= now(); return { ok: true }; });

/* uploads */
on('POST', '/api/uploads', async (d, r) => {
  const u = meReq(d);
  const file = r.form?.get('photo');
  if (!(file instanceof File)) throw new MockError(400, 'NO_FILE', 'Choose a photo to upload.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new MockError(415, 'UNSUPPORTED_IMAGE', `“${file.name.slice(0, 60)}” can’t be used. Use a JPG, PNG or WebP photo under 8 MB.`);
  if (file.size > MAX_UPLOAD_MB * 1048576) throw new MockError(413, 'FILE_TOO_LARGE', 'That photo is over 8 MB. Try a smaller one.');
  const out = await frostFile(file);
  d.uploads = d.uploads.filter((x) => x.used === false && x.userId === u.id).slice(-1); // keep demo storage small
  const id = uuid();
  d.uploads.push({ id, userId: u.id, original: out.original, previews: out.previews, used: false, createdAt: now() });
  return { uploadId: id, width: out.width, height: out.height, originalUrl: out.original, previews: out.previews };
});

/* items */
on('GET', '/api/items/stats', (d) => {
  const waiting = d.items.filter((i) => i.status === 'available');
  const counts: Record<string, number> = {}; waiting.forEach((i) => { counts[i.placeId] = (counts[i.placeId] ?? 0) + 1; });
  return { waiting: waiting.length, returned: d.items.filter((i) => i.status === 'returned').length, avgReturnMinutes: d.stories.length ? Math.round(d.stories.reduce((a, s) => a + s.durationMinutes, 0) / d.stories.length) : null, places: Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, name: zoneName(id), count })) };
});
on('GET', '/api/items', (d, r) => {
  const q = r.query; const when = q.get('when') ?? 'any';
  if (!['today', '3d', 'week', 'month', 'any'].includes(when)) throw invalid('Some fields need fixing.', { when: 'Invalid option' });
  let list = d.items.filter((i) => (q.get('status') === 'all' ? i.status !== 'withdrawn' : i.status === 'available'));
  const kw = (q.get('q') ?? '').trim().toLowerCase(); if (kw) list = list.filter((i) => i.title.toLowerCase().includes(kw));
  const cats = (q.get('category') ?? '').split(',').filter(Boolean); if (cats.length) list = list.filter((i) => cats.includes(i.category));
  const places = (q.get('place') ?? '').split(',').filter(Boolean); if (places.length) list = list.filter((i) => places.includes(i.placeId));
  if (when !== 'any') {
    let since: number;
    if (when === 'today') { const day = new Date().toLocaleDateString('en-CA', { timeZone: TZ }); since = new Date(`${day}T00:00:00+05:00`).getTime(); }
    else since = Date.now() - { '3d': 3, week: 7, month: 30 }[when as '3d']! * 864e5;
    list = list.filter((i) => new Date(i.foundAt).getTime() >= since);
  }
  list.sort((a, b) => (q.get('sort') === 'found' ? b.foundAt.localeCompare(a.foundAt) : b.createdAt.localeCompare(a.createdAt)));
  const limit = Math.min(48, Number(q.get('limit') ?? 24)); const offset = Number(q.get('offset') ?? 0);
  return { total: list.length, items: list.slice(offset, offset + limit).map((i) => serializeItem(d, i)) };
});
on('GET', '/api/items/:id', (d, _r, [id]) => {
  const it = itemById(d, id!); const v = me(d, false);
  if (!it || (it.status === 'withdrawn' && it.finderId !== v?.id)) throw notFound('This item isn’t on the shelf.');
  const isFinder = !!v && v.id === it.finderId; const isClaimant = !!v && v.id === it.claimantId;
  const viewer: Record<string, unknown> = { signedIn: !!v, isFinder, isClaimant, canSeeOriginal: canSeeOriginal(v, it) };
  if (v && !isFinder) {
    const a = d.attempts[`${id}:${v.id}`];
    const locked = a?.lockedUntil && new Date(a.lockedUntil) > new Date() ? a.lockedUntil : null;
    viewer.lockedUntil = locked; viewer.attemptsLeft = locked ? 0 : MAX_ATTEMPTS - (a?.lockedUntil ? 0 : a?.failed ?? 0);
    viewer.blocked = blocked(d, v.id, it.finderId); viewer.canVerify = it.status === 'available' && !locked && !viewer.blocked;
  }
  if (isFinder) viewer.wrongAnswers = d.attemptLog.filter((a) => a.itemId === id && !a.success).length;
  if (isFinder || isClaimant) { viewer.conversationId = d.conversations.find((c) => c.itemId === id)?.id ?? null; viewer.confirmations = { finder: !!it.finderConfirmedAt, owner: !!it.ownerConfirmedAt }; }
  if (viewer.canSeeOriginal) viewer.originalUrl = it.originalImage;
  return { item: serializeItem(d, it), viewer, storyId: it.status === 'returned' ? d.stories.find((s) => s.itemId === id)?.id ?? null : null };
});
on('POST', '/api/items', async (d, r) => {
  const u = meReq(d); const b = r.body; const f: Record<string, string> = {};
  const up = d.uploads.find((x) => x.id === b.uploadId && x.userId === u.id && !x.used);
  if (!up) f.uploadId = 'Add the photo again.';
  if (!CATEGORIES.some((c) => c.id === b.category)) f.category = 'Choose a category.';
  const title = text(f, b.title, 'title', 'Description', 3, 60);
  if (!ZONES.some((z) => z.id === b.placeId)) f.placeId = 'Choose where you found it.';
  const placeDetail = text(f, b.placeDetail, 'placeDetail', 'Exact spot', 0, 80, true);
  const foundAt = new Date(String(b.foundAt ?? ''));
  if (Number.isNaN(foundAt.getTime())) f.foundAt = 'Choose when you found it.';
  else if (foundAt.getTime() > Date.now() + 5 * 60_000) f.foundAt = 'Pick a time that has already happened.';
  else if (foundAt.getTime() < Date.now() - 60 * 864e5) f.foundAt = 'Pick a date within the last 60 days.';
  const question = text(f, b.question, 'question', 'Question', 8, 140);
  const alts = Array.isArray(b.alternatives) ? (b.alternatives as unknown[]).map(String).slice(0, 3) : [];
  if (!validAnswer(b.answer)) f.answer = 'Answers need 2–40 characters.';
  if (alts.some((a) => !validAnswer(a))) f.alternatives = 'Each alternative needs 2–40 characters.';
  const spot = HANDOVER_SPOTS.find((s) => s.id === b.handoverSpot);
  if (!spot) f.handoverSpot = 'Choose a handover spot.';
  if (b.holdAtOffice && !spot?.canHold) f.handoverSpot = 'Choose an office that can hold items.';
  if (!f.answer) for (const a of [String(b.answer), ...alts]) {
    const na = ` ${normalizeAnswer(a)} `;
    if (` ${normalizeAnswer(title)} `.includes(na)) f.title = 'Remove the detail you’re asking about from the description.';
    if (` ${normalizeAnswer(question)} `.includes(na)) f.question = 'The question shouldn’t contain its own answer.';
  }
  if (Object.keys(f).length) throw invalid('Some fields need fixing.', f);
  const strength = ['medium', 'strong', 'maximum'].includes(String(b.blurStrength)) ? String(b.blurStrength) : 'strong';
  const h = await hashAnswers([String(b.answer), ...alts]);
  const it: Item = {
    id: uuid(), finderId: u.id, category: String(b.category), title, placeId: String(b.placeId), placeDetail: placeDetail || null,
    mapX: typeof b.mapX === 'number' ? b.mapX : null, mapY: typeof b.mapY === 'number' ? b.mapY : null, foundAt: foundAt.toISOString(), question,
    answerSalt: h.salt, answerHashes: h.hashes, handoverSpot: spot!.id, availability: str(b.availability) || null, holdAtOffice: !!b.holdAtOffice && !!spot!.canHold,
    officeReceivedAt: null, blurStrength: strength, publicImage: up!.previews[strength]!, originalImage: up!.original, status: 'available', claimantId: null,
    verifiedAt: null, finderConfirmedAt: null, ownerConfirmedAt: null, returnedAt: null, returnedVia: null, createdAt: now(),
  };
  d.items.push(it); d.uploads = d.uploads.filter((x) => x.id !== up!.id);
  return { id: it.id };
});
on('POST', '/api/items/:id/withdraw', (d, _r, [id]) => {
  const u = meReq(d); const it = itemById(d, id!);
  if (!it || it.finderId !== u.id || it.status !== 'available') throw conflict('NOT_WITHDRAWABLE', 'Only your own items that are still waiting can be withdrawn.');
  it.status = 'withdrawn'; return { ok: true };
});
on('POST', '/api/items/:id/verify', async (d, r, [id]) => {
  const u = meReq(d); const it = itemById(d, id!);
  if (!it || it.status === 'withdrawn') throw notFound('This item isn’t on the shelf.');
  if (it.finderId === u.id) throw forbidden('You reported this item, so you can’t claim it.');
  if (it.status !== 'available') throw conflict('ALREADY_CLAIMED', it.status === 'returned' ? 'This item has already been returned to its owner.' : 'Someone has already proven this item is theirs.');
  if (blocked(d, u.id, it.finderId)) throw forbidden('You can’t claim items from this person.');
  const key = `${id}:${u.id}`; const a = (d.attempts[key] ??= { failed: 0, lockedUntil: null });
  if (a.lockedUntil && new Date(a.lockedUntil) > new Date()) throw new MockError(423, 'LOCKED', `Too many wrong answers. Try again after ${LOCK_MINUTES} minutes.`, { lockedUntil: a.lockedUntil, attemptsLeft: 0 });
  if (a.lockedUntil) { a.failed = 0; a.lockedUntil = null; }
  const ok = normalizeAnswer(String(r.body.answer ?? '')).length >= 2 && (await checkAnswer(String(r.body.answer ?? ''), it));
  d.attemptLog.push({ itemId: it.id, userId: u.id, success: ok, at: now() });
  if (!ok) {
    a.failed += 1;
    notify(d, it.finderId, 'wrong_answer', 'Wrong answer on your item', `${it.title} · the item is still safe.`, `/items/${it.id}`);
    if (a.failed >= MAX_ATTEMPTS) { a.failed = 0; a.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString(); throw new MockError(423, 'LOCKED', `Too many wrong answers. Try again after ${LOCK_MINUTES} minutes.`, { lockedUntil: a.lockedUntil, attemptsLeft: 0 }); }
    throw new MockError(422, 'WRONG_ANSWER', 'That answer didn’t match.', { attemptsLeft: MAX_ATTEMPTS - a.failed });
  }
  delete d.attempts[key];
  Object.assign(it, { status: 'claimed', claimantId: u.id, verifiedAt: now() });
  const conv = { id: uuid(), itemId: it.id, finderId: it.finderId, ownerId: u.id, createdAt: now() };
  d.conversations.push(conv);
  d.messages.push({ id: d.seq++, convId: conv.id, senderId: null, kind: 'system', body: 'Ownership verified · only you two can see this chat.', proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: now() });
  notify(d, it.finderId, 'verified', 'Someone verified ownership', `${it.title} · open the chat to plan the handover.`, `/chats/${conv.id}`);
  return { verified: true, conversationId: conv.id, originalUrl: it.originalImage };
});
on('POST', '/api/items/:id/handover/confirm', (d, _r, [id]) => {
  const u = meReq(d); const it = itemById(d, id!);
  if (!it || (it.finderId !== u.id && it.claimantId !== u.id)) throw notFound();
  if (it.status === 'returned') throw conflict('ALREADY_RETURNED', 'This handover is already complete.');
  if (it.status !== 'claimed') throw conflict('NOT_VERIFIED', 'The owner must be verified before a handover can be confirmed.');
  const role = it.finderId === u.id ? 'finder' : 'owner';
  if ((role === 'finder' && it.finderConfirmedAt) || (role === 'owner' && it.ownerConfirmedAt)) throw conflict('ALREADY_CONFIRMED', 'You’ve already confirmed this handover.');
  if (role === 'finder') it.finderConfirmedAt = now(); else it.ownerConfirmedAt = now();
  const conv = d.conversations.find((c) => c.itemId === it.id);
  if (conv) d.messages.push({ id: d.seq++, convId: conv.id, senderId: u.id, kind: 'system', body: `${role === 'finder' ? 'The finder' : 'The owner'} confirmed the handover.`, proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: now() });
  if (!(it.finderConfirmedAt && it.ownerConfirmedAt)) {
    notify(d, role === 'finder' ? it.claimantId! : it.finderId, 'confirm', 'Confirm the handover', `${it.title} · the other person confirmed. Tap confirm once it’s done.`, conv ? `/chats/${conv.id}` : undefined);
    return { returned: false };
  }
  return { returned: true, ...completeReturn(d, it, 'handover') };
});

/* conversations */
on('GET', '/api/conversations', (d) => {
  const u = meReq(d);
  const list = d.conversations.filter((c) => c.finderId === u.id || c.ownerId === u.id).map((c) => {
    const it = itemById(d, c.itemId)!; const last = d.messages.filter((m) => m.convId === c.id).at(-1);
    return { id: c.id, itemId: c.itemId, itemTitle: it.title, itemStatus: it.status, role: c.finderId === u.id ? 'finder' : 'owner', otherName: firstName(d, c.finderId === u.id ? c.ownerId : c.finderId), lastMessage: last?.body ?? null, lastAt: last?.createdAt ?? null, photoUrl: it.originalImage };
  }).sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
  return { conversations: list };
});
on('GET', '/api/conversations/:id', (d, r, [id]) => {
  const u = meReq(d); const c = convOf(d, id!, u); const it = itemById(d, c.itemId)!;
  const after = Number(r.query.get('after') ?? 0); const otherId = c.finderId === u.id ? c.ownerId : c.finderId; const op = points(d, otherId);
  const plan = d.messages.filter((m) => m.convId === c.id && m.kind === 'proposal' && m.proposalStatus === 'accepted').at(-1);
  return {
    id: c.id, role: c.finderId === u.id ? 'finder' : 'owner', other: { id: otherId, firstName: firstName(d, otherId), points: op, ...levelFor(op) },
    item: { id: it.id, title: it.title, status: it.status, category: it.category, placeName: zoneName(it.placeId), defaultSpotId: it.handoverSpot, defaultSpotName: spotName(it.handoverSpot), photoUrl: it.originalImage },
    plan: plan ? { spotId: plan.proposalSpot, spotName: spotName(plan.proposalSpot ?? ''), time: plan.proposalTime } : null,
    confirmations: { finder: !!it.finderConfirmedAt, owner: !!it.ownerConfirmedAt }, blocked: blocked(d, u.id, otherId),
    storyId: it.status === 'returned' ? d.stories.find((s) => s.itemId === it.id)?.id ?? null : null,
    messages: d.messages.filter((m) => m.convId === c.id && m.id > after).map((m) => serializeMessage(m, u.id)),
  };
});
function writable(d: DB, c: { finderId: string; ownerId: string }, u: User) {
  const other = c.finderId === u.id ? c.ownerId : c.finderId;
  if (blocked(d, u.id, other)) throw forbidden('Messaging is turned off between you two.');
  return other;
}
on('POST', '/api/conversations/:id/messages', (d, r, [id]) => {
  const u = meReq(d); const c = convOf(d, id!, u); const f: Record<string, string> = {};
  const body = text(f, r.body.body, 'body', 'Message', 1, 1000); if (Object.keys(f).length) throw invalid('Some fields need fixing.', f);
  const other = writable(d, c, u);
  const m: Message = { id: d.seq++, convId: c.id, senderId: u.id, kind: 'text', body, proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: now() };
  d.messages.push(m);
  if (!d.notifications.some((n) => n.userId === other && n.type === 'message' && n.link === `/chats/${c.id}` && !n.readAt)) notify(d, other, 'message', `New message from ${u.name.split(' ')[0]}`, `“${body.slice(0, 80)}”`, `/chats/${c.id}`);
  return { message: serializeMessage(m, u.id) };
});
on('POST', '/api/conversations/:id/proposals', (d, r, [id]) => {
  const u = meReq(d); const c = convOf(d, id!, u);
  if (!HANDOVER_SPOTS.some((s) => s.id === r.body.spotId)) throw invalid('Choose a handover spot.', { spotId: 'Choose a handover spot.' });
  const t = new Date(String(r.body.time ?? ''));
  if (Number.isNaN(t.getTime()) || t.getTime() < Date.now() - 10 * 60_000) throw invalid('Pick a time in the future.', { time: 'Pick a time in the future.' });
  const other = writable(d, c, u);
  if (itemById(d, c.itemId)!.status !== 'claimed') throw conflict('NOT_ACTIVE', 'This handover is no longer active.');
  d.messages.forEach((m) => { if (m.convId === c.id && m.kind === 'proposal' && m.proposalStatus === 'pending') m.proposalStatus = 'superseded'; });
  const m: Message = { id: d.seq++, convId: c.id, senderId: u.id, kind: 'proposal', body: `Handover proposed: ${spotName(String(r.body.spotId))}`, proposalSpot: String(r.body.spotId), proposalTime: t.toISOString(), proposalStatus: 'pending', createdAt: now() };
  d.messages.push(m);
  notify(d, other, 'proposal', 'Handover time proposed', `${spotName(m.proposalSpot!)} — open the chat to accept.`, `/chats/${c.id}`);
  return { message: serializeMessage(m, u.id) };
});
on('POST', '/api/conversations/:id/proposals/:mid/respond', (d, r, [id, mid]) => {
  const u = meReq(d); const c = convOf(d, id!, u); writable(d, c, u);
  const m = d.messages.find((x) => x.id === Number(mid) && x.convId === c.id && x.kind === 'proposal');
  if (!m) throw notFound('Proposal not found.');
  if (m.senderId === u.id) throw forbidden('The other person needs to respond to your proposal.');
  if (m.proposalStatus !== 'pending') throw conflict('ALREADY_ANSWERED', 'This proposal was already answered.');
  const accept = r.body.accept === true; m.proposalStatus = accept ? 'accepted' : 'declined';
  const when = new Date(m.proposalTime!).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: TZ });
  d.messages.push({ id: d.seq++, convId: c.id, senderId: u.id, kind: 'system', body: accept ? `Plan agreed: ${spotName(m.proposalSpot!)} · ${when}` : 'Proposal declined — suggest another time.', proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: now() });
  notify(d, m.senderId!, 'proposal', accept ? 'Handover plan accepted' : 'Proposal declined', accept ? `${spotName(m.proposalSpot!)} · ${when}` : 'Suggest another time in the chat.', `/chats/${c.id}`);
  return { ok: true };
});

/* stories */
on('GET', '/api/stories', (d, r) => {
  const v = me(d, false); const filter = r.query.get('filter') ?? 'all'; let list = [...d.stories];
  if (filter === 'week') list = list.filter((s) => Date.now() - new Date(s.createdAt).getTime() < 7 * 864e5);
  const cat = r.query.get('category'); if (cat) list = list.filter((s) => s.category === cat);
  list.sort((a, b) => (filter === 'fastest' ? a.durationMinutes - b.durationMinutes : b.createdAt.localeCompare(a.createdAt)));
  const counts: Record<string, number> = {}; d.stories.forEach((s) => { counts[s.foundPlace] = (counts[s.foundPlace] ?? 0) + 1; });
  return { stories: list.slice(0, Number(r.query.get('limit') ?? 24)).map((s) => serializeStory(d, s, v)), stats: { returned: d.stories.length, avgMinutes: d.stories.length ? Math.round(d.stories.reduce((a, s) => a + s.durationMinutes, 0) / d.stories.length) : null, topPlace: Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null } };
});
on('GET', '/api/stories/:id', (d, _r, [id]) => {
  const s = d.stories.find((x) => x.id === id); if (!s) throw notFound('Story not found.');
  const it = itemById(d, s.itemId)!;
  return { story: { ...serializeStory(d, s, me(d, false)), timeline: { foundAt: it.foundAt, reportedAt: it.createdAt, verifiedAt: it.verifiedAt, returnedAt: it.returnedAt, via: it.returnedVia } } };
});
on('POST', '/api/stories/:id/note', (d, r, [id]) => {
  const u = meReq(d); const s = d.stories.find((x) => x.id === id); if (!s) throw notFound();
  const f: Record<string, string> = {}; const note = text(f, r.body.note, 'note', 'Note', 3, 280); if (Object.keys(f).length) throw invalid('Some fields need fixing.', f);
  if (s.ownerId !== u.id) throw forbidden('Only the owner can add the thank-you note.');
  if (s.thankNote) throw conflict('ALREADY_NOTED', 'You’ve already added a note.');
  s.thankNote = note; const pts = award(d, s.finderId, 'THANK_NOTE', s.id); s.pointsAwarded += pts;
  notify(d, s.finderId, 'story', 'The owner said thanks', `“${note.slice(0, 80)}” · +${pts} pts`, `/stories/${s.id}`);
  return { ok: true };
});
on('POST', '/api/stories/:id/thanks', (d, _r, [id]) => {
  const u = meReq(d); const s = d.stories.find((x) => x.id === id); if (!s) throw notFound();
  if (!d.storyThanks.some((t) => t.storyId === s.id && t.userId === u.id)) { d.storyThanks.push({ storyId: s.id, userId: u.id }); s.thanksCount += 1; }
  return { thanksCount: s.thanksCount, thanked: true };
});

/* safety */
on('POST', '/api/safety/reports', (d, r) => {
  const u = meReq(d); const b = r.body;
  if (!REPORT_REASONS.some((x) => x.id === b.reason)) throw invalid('Choose a reason.', { reason: 'Choose a reason.' });
  let reported: string | null = null; let itemId = (b.itemId as string) ?? null;
  if (b.conversationId) { const c = convOf(d, String(b.conversationId), u); reported = c.finderId === u.id ? c.ownerId : c.finderId; itemId ??= c.itemId; }
  else if (itemId) { const it = itemById(d, itemId); if (!it) throw notFound(); reported = it.finderId; }
  if (!reported || reported === u.id) throw new MockError(400, 'VALIDATION', 'You can’t report yourself.');
  d.reports.push({ id: uuid(), reporterId: u.id, reportedUserId: reported, itemId, conversationId: (b.conversationId as string) ?? null, reason: String(b.reason), details: str(b.details) || null, status: 'open', createdAt: now() });
  if (b.block && b.conversationId && !d.blocks.some((x) => x.blockerId === u.id && x.blockedId === reported)) d.blocks.push({ blockerId: u.id, blockedId: reported });
  return { ok: true, blocked: !!b.block };
});
on('POST', '/api/safety/blocks', (d, r) => {
  const u = meReq(d); const c = convOf(d, String(r.body.conversationId), u); const other = c.finderId === u.id ? c.ownerId : c.finderId;
  if (!d.blocks.some((x) => x.blockerId === u.id && x.blockedId === other)) d.blocks.push({ blockerId: u.id, blockedId: other });
  return { ok: true };
});

/* staff */
const staff = (d: DB) => { const u = meReq(d); if (u.role !== 'staff') throw forbidden('Staff only.'); return u; };
on('GET', '/api/staff/items', (d) => {
  staff(d);
  const items = d.items.filter((i) => i.holdAtOffice && i.status !== 'withdrawn').sort((a, b) => Number(a.status === 'returned') - Number(b.status === 'returned') || b.createdAt.localeCompare(a.createdAt)).map((i) => ({
    id: i.id, title: i.title, categoryLabel: categoryOf(i.category).label, placeName: zoneName(i.placeId), desk: spotName(i.handoverSpot), status: i.status, createdAt: i.createdAt,
    receivedAt: i.officeReceivedAt, returnedAt: i.returnedAt, handedInBy: d.users.find((u) => u.id === i.finderId)?.name ?? '', verifiedClaimant: d.users.find((u) => u.id === i.claimantId)?.name ?? null, photoUrl: i.originalImage,
  }));
  return { items, stats: { held: items.filter((i) => i.receivedAt && i.status !== 'returned').length, awaitingDropOff: items.filter((i) => !i.receivedAt && i.status !== 'returned').length, toVerify: items.filter((i) => i.status === 'claimed').length, returnedThisMonth: items.filter((i) => i.returnedAt && Date.now() - new Date(i.returnedAt).getTime() < 30 * 864e5).length, older30: items.filter((i) => i.status !== 'returned' && Date.now() - new Date(i.createdAt).getTime() > 30 * 864e5).length } };
});
on('POST', '/api/staff/items/:id/receive', (d, _r, [id]) => {
  staff(d); const it = itemById(d, id!);
  if (!it || !it.holdAtOffice || it.officeReceivedAt || !['available', 'claimed'].includes(it.status)) throw conflict('NOT_RECEIVABLE', 'This item isn’t waiting to be dropped off.');
  it.officeReceivedAt = now(); notify(d, it.finderId, 'office', 'Item received at the office', `${it.title} is now held by staff. Thank you!`); return { ok: true };
});
on('POST', '/api/staff/items/:id/return', (d, _r, [id]) => {
  staff(d); const it = itemById(d, id!);
  if (!it || !it.holdAtOffice) throw notFound();
  if (it.status === 'returned') throw conflict('ALREADY_RETURNED', 'Already returned.');
  if (!it.officeReceivedAt) throw conflict('NOT_RECEIVED', 'Mark the item as received before returning it.');
  it.finderConfirmedAt ??= now(); it.ownerConfirmedAt ??= now();
  return { returned: true, ...completeReturn(d, it, 'office') };
});
on('GET', '/api/staff/reports', (d) => {
  staff(d);
  return { reports: [...d.reports].sort((a, b) => Number(a.status !== 'open') - Number(b.status !== 'open') || b.createdAt.localeCompare(a.createdAt)).map((r) => ({ id: r.id, reason: REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason, details: r.details, status: r.status, createdAt: r.createdAt, reportedName: d.users.find((u) => u.id === r.reportedUserId)?.name ?? '', itemTitle: r.itemId ? itemById(d, r.itemId)?.title ?? null : null, hasConversation: !!r.conversationId })) };
});
on('POST', '/api/staff/reports/:id/resolve', (d, r, [id]) => {
  staff(d); const rep = d.reports.find((x) => x.id === id); if (!rep) throw notFound();
  if (rep.status !== 'open') throw conflict('ALREADY_RESOLVED', 'This report was already resolved.');
  const decision = r.body.decision === 'upheld' ? 'upheld' : 'dismissed'; rep.status = decision;
  if (decision === 'upheld') { award(d, rep.reportedUserId, 'REPORT_UPHELD', rep.id); notify(d, rep.reportedUserId, 'points', '−50 trust points', 'Staff upheld a report about your behaviour. Please follow the community guidelines.'); }
  return { ok: true };
});

/* ----------------------------------------------------------------- entry */
let chain: Promise<unknown> = Promise.resolve();

/** Handles one request. Requests are serialised so lockouts can't be raced, mirroring the server's row locks. */
export function mockRequest(method: string, url: string, body?: unknown, form?: FormData): Promise<unknown> {
  const run = async () => {
    const d = await ensureSeeded();
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 180)); // realistic latency so loading states are visible
    const u = new URL(url, 'http://demo.local');
    for (const [m, re, h] of routes) {
      const match = m === method && u.pathname.match(re);
      if (match) {
        const out = await h(d, { method, path: u.pathname, query: u.searchParams, body: (body as Record<string, unknown>) ?? {}, form }, match.slice(1).map(decodeURIComponent));
        if (method !== 'GET') saveDb(); else if (u.pathname === '/api/meta') { /* no write */ }
        return out;
      }
    }
    throw notFound('Unknown API route.');
  };
  const p = chain.then(run, run);
  chain = p.catch(() => undefined);
  return p;
}

/** Wipes the demo data; the next request re-seeds it. */
export function resetDemo() { resetDb(); }
export const demoDb = () => getDb();
