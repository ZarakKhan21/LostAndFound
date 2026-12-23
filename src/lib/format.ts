const TZ = 'Asia/Karachi';
export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ });
}
export function foundLabel(iso: string) {
  const d = new Date(iso); const today = new Date();
  const sameDay = d.toLocaleDateString('en-GB', { timeZone: TZ }) === today.toLocaleDateString('en-GB', { timeZone: TZ });
  const time = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  if (sameDay) return `Today, ${time}`;
  const y = new Date(today.getTime() - 864e5);
  if (d.toLocaleDateString('en-GB', { timeZone: TZ }) === y.toLocaleDateString('en-GB', { timeZone: TZ })) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ })}, ${time}`;
}
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
export const dateLong = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
export const dateShort = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ });
export function duration(min: number | null | undefined) {
  if (min == null) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60); const m = min % 60;
  if (h < 48) return m ? `${h} h ${String(m).padStart(2, '0')} m` : `${h} h`;
  return `${Math.round(h / 24)} days`;
}
export function greeting(d = new Date()) {
  const h = Number(d.toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: TZ }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
/** Value for <input type="datetime-local"> in local time */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
