/** Report drafts are kept on this device (PACT: finders get interrupted). */
const KEY = 'lfs.reportDraft.v1';
export type Draft = {
  step: number; uploadId?: string; previews?: Record<string, string>; originalUrl?: string; blurStrength: 'medium' | 'strong' | 'maximum'; checkedPhoto: boolean;
  category: string; title: string; foundAt: string; placeId: string; placeDetail: string; mapX?: number; mapY?: number;
  question: string; answer: string; alternatives: string; handoverSpot: string; holdAtOffice: boolean; availability: string[]; savedAt?: string;
};
export function loadDraft(): Draft | null {
  try { const raw = localStorage.getItem(KEY); return raw ? (JSON.parse(raw) as Draft) : null; } catch { return null; }
}
// The secret answer is never written to the device — only the step data needed to resume.
export function saveDraft(d: Draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, answer: '', alternatives: '', savedAt: new Date().toISOString() })); } catch { /* storage unavailable */ }
}
export function clearDraft() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
