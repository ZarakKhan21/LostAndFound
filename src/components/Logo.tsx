import { KeyRound } from 'lucide-react';
export function LogoMark({ size = 36 }: { size?: number }) {
  return <span className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-pine" style={{ width: size, height: size }} aria-hidden><KeyRound className="text-brass" style={{ width: size * 0.55, height: size * 0.55 }} /></span>;
}
export function Logo() {
  return <span className="inline-flex items-center gap-2.5"><LogoMark /><span className="font-display text-[20px] font-semibold tracking-tight">Lost &amp; Found Stories</span></span>;
}
