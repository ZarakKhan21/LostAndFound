// Reference data + rules (same values the real backend used).
export const CATEGORIES = [
  { id: 'keys', label: 'Keys', noun: 'Keys' },
  { id: 'electronics', label: 'Phones & electronics', noun: 'A phone' },
  { id: 'bottles', label: 'Bottles', noun: 'A water bottle' },
  { id: 'bags', label: 'Bags', noun: 'A bag' },
  { id: 'id-cards', label: 'ID & cards', noun: 'A student card' },
  { id: 'books', label: 'Books & notes', noun: 'A notebook' },
  { id: 'other', label: 'Other', noun: 'An item' },
];
// Coordinates are in the 800×500 campus-map space.
export const ZONES = [
  { id: 'library', name: 'Library', x: 80, y: 64, w: 170, h: 116 },
  { id: 'cs-department', name: 'CS Department', x: 315, y: 56, w: 185, h: 124 },
  { id: 'admin-block', name: 'Admin Block', x: 565, y: 64, w: 175, h: 116 },
  { id: 'cafeteria', name: 'Cafeteria', x: 80, y: 262, w: 160, h: 134 },
  { id: 'academic-block', name: 'Academic Block', x: 315, y: 262, w: 185, h: 134 },
  { id: 'sports-ground', name: 'Sports Ground', x: 560, y: 250, w: 200, h: 150 },
  { id: 'parking', name: 'Parking', x: 580, y: 452, w: 110, h: 40 },
  { id: 'bus-stop', name: 'Bus Stop', x: 34, y: 452, w: 78, h: 34 },
  { id: 'main-gate', name: 'Main Gate', x: 350, y: 448, w: 60, h: 52 },
];
export const HANDOVER_SPOTS = [
  { id: 'library-desk', name: 'Library front desk', hours: 'Staffed 8 am – 8 pm', canHold: true },
  { id: 'cs-office', name: 'CS Department office (G-12)', hours: 'Staffed 9 am – 4 pm', canHold: false },
  { id: 'security-office', name: 'Security office, Main Gate', hours: 'Open 24/7', canHold: true },
  { id: 'cafeteria-counter', name: 'Cafeteria counter', hours: 'Busy, public · 9 am – 6 pm', canHold: false },
  { id: 'admin-desk', name: 'Admin Block reception', hours: 'Staffed 9 am – 5 pm', canHold: false },
];
export const SUGGESTED_QUESTIONS: Record<string, string[]> = {
  keys: ['What is printed on the key fob?', 'How many keys are on the ring?', 'What colour is the key fob?'],
  electronics: ['What is the lock-screen wallpaper?', 'What colour is the case?', 'What sticker is on the back?'],
  bottles: ['What sticker is on the bottle?', 'What colour is the cap?', 'What is written on the bottom?'],
  bags: ['What keychain is attached?', 'What is in the front pocket?', 'What colour is the inside lining?'],
  'id-cards': ['What colour is the card holder?', 'What is attached to the lanyard?', 'What is the first letter of the department on the card?'],
  books: ['What is drawn on the first page?', 'What sticker is on the cover?', 'Which subject is written inside?'],
  other: ['What colour is it inside?', 'What is written on it?', 'What is attached to it?'],
};
export const REPORT_REASONS = [
  { id: 'personal-info', label: 'Asking for personal information' },
  { id: 'unsafe-meeting', label: 'Pressuring me to meet somewhere unsafe' },
  { id: 'false-claim', label: 'Claiming an item that isn’t theirs' },
  { id: 'harassment', label: 'Harassment or abusive messages' },
  { id: 'other', label: 'Something else' },
];
export const RULES = {
  RETURNED: { delta: 20, label: 'Item returned (both confirmed)' },
  FAST_RETURN: { delta: 5, label: 'Fast return — under 3 hours from reporting' },
  THANK_NOTE: { delta: 2, label: 'Owner leaves a thank-you note' },
  REPORT_UPHELD: { delta: -50, label: 'Report against you upheld by staff' },
} as const;
export type RuleKey = keyof typeof RULES;
export const FAST_RETURN_MINUTES = 180;
export const LEVELS = [{ name: 'Newcomer', min: 0 }, { name: 'Helper', min: 50 }, { name: 'Guardian', min: 150 }, { name: 'Campus Hero', min: 400 }];
export const MAX_ATTEMPTS = 3;
export const LOCK_MINUTES = 30;
export const MAX_UPLOAD_MB = 8;

export function levelFor(points: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (points >= l.min) idx = i; });
  const next = LEVELS[idx + 1];
  return { level: LEVELS[idx]!.name, nextLevel: next?.name ?? null, pointsToNext: next ? next.min - points : 0, nextAt: next?.min ?? null };
}
export const zoneName = (id: string) => ZONES.find((z) => z.id === id)?.name ?? id;
export const spotName = (id: string) => HANDOVER_SPOTS.find((s) => s.id === id)?.name ?? id;
export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]!;

/** Conservative normalisation: NFKC, lower-case, punctuation → space, one leading article dropped. */
export function normalizeAnswer(raw: string) {
  let t = raw.normalize('NFKC').toLocaleLowerCase('en-US');
  t = t.replace(/[‘’'`]/g, '');
  t = t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  return t.replace(/^(the|a|an) (?=\S)/, '');
}
export function humanDuration(min: number) {
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'}`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} hour${h === 1 ? '' : 's'}`;
  return `${Math.round(h / 24)} days`;
}
