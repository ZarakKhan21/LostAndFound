import { categoryOf, humanDuration, normalizeAnswer, spotName, zoneName } from './reference';

/**
 * In-browser demo database, persisted to localStorage.
 * Frontend-only build: there is no server, so this replaces PostgreSQL.
 */
export type User = { id: string; email: string; name: string; pwSalt: string; pwHash: string; role: 'student' | 'staff'; staffDesk: string | null; createdAt: string };
export type Item = {
  id: string; finderId: string; category: string; title: string; placeId: string; placeDetail: string | null; mapX: number | null; mapY: number | null;
  foundAt: string; question: string; answerSalt: string; answerHashes: string[]; handoverSpot: string; availability: string | null; holdAtOffice: boolean;
  officeReceivedAt: string | null; blurStrength: string; publicImage: string; originalImage: string;
  status: 'available' | 'claimed' | 'returned' | 'withdrawn'; claimantId: string | null; verifiedAt: string | null;
  finderConfirmedAt: string | null; ownerConfirmedAt: string | null; returnedAt: string | null; returnedVia: 'handover' | 'office' | null; createdAt: string;
};
export type Upload = { id: string; userId: string; original: string; previews: Record<string, string>; used: boolean; createdAt: string };
export type Conversation = { id: string; itemId: string; finderId: string; ownerId: string; createdAt: string };
export type Message = { id: number; convId: string; senderId: string | null; kind: 'text' | 'system' | 'proposal'; body: string; proposalSpot: string | null; proposalTime: string | null; proposalStatus: 'pending' | 'accepted' | 'declined' | 'superseded' | null; createdAt: string };
export type Story = { id: string; itemId: string; finderId: string; ownerId: string | null; headline: string; category: string; foundPlace: string; handoverSpot: string; durationMinutes: number; pointsAwarded: number; thankNote: string | null; thanksCount: number; createdAt: string };
export type Notification = { id: number; userId: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };
export type Report = { id: string; reporterId: string; reportedUserId: string; itemId: string | null; conversationId: string | null; reason: string; details: string | null; status: 'open' | 'upheld' | 'dismissed'; createdAt: string };
export type DB = {
  version: 1; sessionUserId: string | null; seq: number;
  users: User[]; uploads: Upload[]; items: Item[];
  attempts: Record<string, { failed: number; lockedUntil: string | null }>;
  attemptLog: { itemId: string; userId: string; success: boolean; at: string }[];
  conversations: Conversation[]; messages: Message[]; stories: Story[]; storyThanks: { storyId: string; userId: string }[];
  ledger: { userId: string; delta: number; reason: string; ref: string; at: string }[];
  notifications: Notification[]; reports: Report[]; blocks: { blockerId: string; blockedId: string }[];
};

const KEY = 'lfs.demoDb.v1';
const PEPPER = 'frontend-demo-pepper';
export const uuid = () => crypto.randomUUID();
const salt = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

export async function sha(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const hashPassword = async (pw: string, s = salt()) => ({ salt: s, hash: await sha(`${s}:${pw}`) });
export async function hashAnswers(answers: string[], s = salt()) {
  const set = [...new Set(answers.map(normalizeAnswer))];
  return { salt: s, hashes: await Promise.all(set.map((a) => sha(`${PEPPER}:${s}:${a}`))) };
}
export const checkAnswer = async (raw: string, item: Item) => item.answerHashes.includes(await sha(`${PEPPER}:${item.answerSalt}:${normalizeAnswer(raw)}`));

let db: DB | null = null;
export function getDb(): DB {
  if (db) return db;
  try { const raw = localStorage.getItem(KEY); if (raw) { db = JSON.parse(raw) as DB; return db; } } catch { /* fall through */ }
  throw new Error('NOT_SEEDED');
}
export function saveDb() {
  if (!db) return;
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch {
    // Storage full: drop unused upload data first, then retry once.
    db.uploads = db.uploads.filter((u) => !u.used && Date.now() - new Date(u.createdAt).getTime() < 3600_000).slice(-2);
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* keep in memory only */ }
  }
}
export function resetDb() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } db = null; }

const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
export const DEMO_PASSWORD = 'LostFound!2026';
export const STAFF_PASSWORD = 'StaffDesk!2026';

export async function ensureSeeded(): Promise<DB> {
  try { return getDb(); } catch { /* seed below */ }
  const d: DB = { version: 1, sessionUserId: null, seq: 1, users: [], uploads: [], items: [], attempts: {}, attemptLog: [], conversations: [], messages: [], stories: [], storyThanks: [], ledger: [], notifications: [], reports: [], blocks: [] };
  const U: Record<string, string> = {};
  for (const [k, name, email, role, desk] of [
    ['zarak', 'Zarak Khan', 'zarak@cuiatd.edu.pk', 'student', null], ['hamza', 'Hamza Ali', 'hamza@cuiatd.edu.pk', 'student', null],
    ['areeba', 'Areeba Noor', 'areeba@cuiatd.edu.pk', 'student', null], ['ayesha', 'Ayesha Tariq', 'ayesha@cuiatd.edu.pk', 'student', null],
    ['staff', 'Saleem Desk', 'staff@cuiatd.edu.pk', 'staff', 'Library front desk'],
  ] as const) {
    const pw = await hashPassword(role === 'staff' ? STAFF_PASSWORD : DEMO_PASSWORD);
    const id = uuid(); U[k] = id;
    d.users.push({ id, email, name, pwSalt: pw.salt, pwHash: pw.hash, role, staffDesk: desk, createdAt: ago(24 * 40) });
  }
  type S = { finder: string; img: string; category: string; title: string; place: string; detail?: string; xy: [number, number]; foundH: number; createdH: number; q: string; a: string[]; spot: string; hold?: boolean; received?: boolean; availability?: string };
  async function item(s: S) {
    const h = await hashAnswers(s.a);
    const it: Item = {
      id: uuid(), finderId: U[s.finder]!, category: s.category, title: s.title, placeId: s.place, placeDetail: s.detail ?? null, mapX: s.xy[0], mapY: s.xy[1],
      foundAt: ago(s.foundH), question: s.q, answerSalt: h.salt, answerHashes: h.hashes, handoverSpot: s.spot, availability: s.availability ?? null,
      holdAtOffice: !!s.hold, officeReceivedAt: s.received ? ago(s.createdH - 0.5) : null, blurStrength: 'strong',
      publicImage: `/demo/${s.img}-strong.jpg`, originalImage: `/demo/${s.img}.jpg`, status: 'available', claimantId: null, verifiedAt: null,
      finderConfirmedAt: null, ownerConfirmedAt: null, returnedAt: null, returnedVia: null, createdAt: ago(s.createdH),
    };
    d.items.push(it); return it;
  }
  await item({ finder: 'hamza', img: 'keys', category: 'keys', title: 'Key ring with teal fob', place: 'library', detail: '2nd floor reading area', xy: [165, 122], foundH: 2.4, createdH: 2.3, q: 'What is printed on the key fob?', a: ['yellow star', 'star'], spot: 'library-desk', availability: 'Today after 2 pm' });
  await item({ finder: 'areeba', img: 'bottle', category: 'bottles', title: 'Steel water bottle', place: 'sports-ground', detail: 'Bench near the track', xy: [660, 325], foundH: 5.2, createdH: 5, q: 'What is drawn on the sticker?', a: ['mountain', 'mountains'], spot: 'admin-desk' });
  await item({ finder: 'areeba', img: 'phone', category: 'electronics', title: 'Phone in maroon case', place: 'cafeteria', detail: 'Table by the window', xy: [160, 329], foundH: 3, createdH: 2.8, q: 'What is the lock-screen wallpaper?', a: ['sunset'], spot: 'security-office', hold: true, received: true });
  await item({ finder: 'hamza', img: 'earphones', category: 'electronics', title: 'White earphone case', place: 'cs-department', detail: 'Lab 3', xy: [407, 118], foundH: 26, createdH: 25, q: 'What is engraved on the back of the case?', a: ['wavy line', 'wave', 'waves'], spot: 'cs-office' });
  await item({ finder: 'zarak', img: 'notebook', category: 'books', title: 'Red spiral notebook', place: 'bus-stop', xy: [73, 469], foundH: 50, createdH: 49, q: 'What is drawn on the round sticker on the cover?', a: ['eye'], spot: 'cafeteria-counter' });
  await item({ finder: 'hamza', img: 'student-card', category: 'id-cards', title: 'Student card on a blue lanyard', place: 'main-gate', xy: [380, 470], foundH: 1.2, createdH: 1, q: 'What colour is the card holder clip?', a: ['grey', 'gray'], spot: 'library-desk', hold: true });

  // A verified claim with an active chat: Zarak (owner) ↔ Hamza (finder)
  const b2 = await item({ finder: 'hamza', img: 'bottle', category: 'bottles', title: 'Blue-capped bottle', place: 'academic-block', xy: [407, 329], foundH: 28, createdH: 27, q: 'What is drawn on the sticker?', a: ['mountain'], spot: 'library-desk' });
  Object.assign(b2, { status: 'claimed', claimantId: U.zarak, verifiedAt: ago(3) });
  const conv = { id: uuid(), itemId: b2.id, finderId: U.hamza!, ownerId: U.zarak!, createdAt: ago(3) };
  d.conversations.push(conv);
  const msg = (senderId: string | null, kind: Message['kind'], body: string, h: number, p?: Partial<Message>) => d.messages.push({ id: d.seq++, convId: conv.id, senderId, kind, body, proposalSpot: null, proposalTime: null, proposalStatus: null, createdAt: ago(h), ...p });
  msg(null, 'system', 'Ownership verified · only you two can see this chat.', 3);
  msg(U.hamza!, 'text', 'Hi! I have your bottle — I’m at the library most of today.', 2.9);
  msg(U.zarak!, 'text', 'Thank you so much! Could we meet at the front desk?', 2.8);
  msg(U.hamza!, 'proposal', 'Handover proposed: Library front desk', 2.7, { proposalSpot: 'library-desk', proposalTime: new Date(Date.now() + 2 * 3600_000).toISOString(), proposalStatus: 'pending' });

  // Returned history → stories + points
  async function returned(s: S & { owner: string | null; hoursToReturn: number; note?: string; thanks?: number }) {
    const it = await item(s);
    const at = new Date(new Date(it.createdAt).getTime() + s.hoursToReturn * 3600_000).toISOString();
    const minutes = Math.round(s.hoursToReturn * 60);
    Object.assign(it, { status: 'returned', claimantId: s.owner ? U[s.owner] : null, verifiedAt: at, finderConfirmedAt: at, ownerConfirmedAt: at, returnedAt: at, returnedVia: 'handover' });
    let pts = 20; d.ledger.push({ userId: U[s.finder]!, delta: 20, reason: 'RETURNED', ref: it.id, at });
    if (minutes < 180) { pts += 5; d.ledger.push({ userId: U[s.finder]!, delta: 5, reason: 'FAST_RETURN', ref: it.id, at }); }
    const st: Story = { id: uuid(), itemId: it.id, finderId: U[s.finder]!, ownerId: s.owner ? U[s.owner]! : null, headline: `${categoryOf(s.category).noun} found at the ${zoneName(s.place)}, home in ${humanDuration(minutes)}.`, category: s.category, foundPlace: zoneName(s.place), handoverSpot: spotName(s.spot), durationMinutes: minutes, pointsAwarded: pts + (s.note ? 2 : 0), thankNote: s.note ?? null, thanksCount: s.thanks ?? 0, createdAt: at };
    d.stories.push(st);
    if (s.note) d.ledger.push({ userId: U[s.finder]!, delta: 2, reason: 'THANK_NOTE', ref: st.id, at });
  }
  await returned({ finder: 'zarak', owner: 'areeba', img: 'backpack', category: 'bags', title: 'Navy backpack', place: 'academic-block', xy: [407, 329], foundH: 130, createdH: 129, hoursToReturn: 5, q: 'What keychain is attached?', a: ['red circle'], spot: 'library-desk', note: 'My whole semester was in there. Thank you, Zarak!', thanks: 18 });
  await returned({ finder: 'hamza', owner: 'ayesha', img: 'keys', category: 'keys', title: 'Silver keys on a ring', place: 'library', xy: [165, 122], foundH: 76, createdH: 75, hoursToReturn: 2.1, q: 'How many keys are on the ring?', a: ['two'], spot: 'library-desk', note: 'The question was spot on. Got them back before my 9 am lab.', thanks: 24 });
  await returned({ finder: 'areeba', owner: 'zarak', img: 'bottle', category: 'bottles', title: 'Teal bottle', place: 'sports-ground', xy: [660, 325], foundH: 100, createdH: 99, hoursToReturn: 0.67, q: 'What is drawn on the sticker?', a: ['mountain'], spot: 'admin-desk', note: 'I’d never have checked the sports ground. Thank you!', thanks: 9 });
  await returned({ finder: 'hamza', owner: null, img: 'student-card', category: 'id-cards', title: 'Student card', place: 'bus-stop', xy: [73, 469], foundH: 52, createdH: 51, hoursToReturn: 1.1, q: 'What colour is the card holder clip?', a: ['grey'], spot: 'security-office', thanks: 6 });

  d.notifications.push({ id: d.seq++, userId: U.zarak!, type: 'proposal', title: 'Handover time proposed', body: 'Library front desk — open the chat to accept.', link: `/chats/${conv.id}`, readAt: null, createdAt: ago(2.7) });
  d.notifications.push({ id: d.seq++, userId: U.hamza!, type: 'points', title: '+25 trust points', body: 'Silver keys returned. Thank you!', link: null, readAt: null, createdAt: ago(73) });
  db = d; saveDb();
  return d;
}
