import type { KeyboardEvent } from 'react';
import { useMeta } from '../lib/meta';

/**
 * Illustrated campus map (no external map provider needed). Buildings are
 * focusable buttons: click / Enter / Space drops the pin. Read-only when no onPick.
 */
export function CampusMap({ selected, pin, onPick, className = '', compact = false }:
  { selected?: string | null; pin?: { x: number; y: number; label?: string } | null; onPick?: (zoneId: string, x: number, y: number) => void; className?: string; compact?: boolean }) {
  const meta = useMeta();
  const zones = meta?.zones ?? [];
  const interactive = !!onPick;
  const pick = (id: string, x: number, y: number) => onPick?.(id, x, y);
  const onKey = (e: KeyboardEvent, id: string, x: number, y: number) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id, x, y); } };
  return (
    <svg viewBox="0 0 800 500" className={`block w-full rounded-[16px] ${className}`} role={interactive ? 'group' : 'img'}
      aria-label={interactive ? 'Campus map — choose the building where you found the item' : `Campus map${pin?.label ? `, pin at ${pin.label}` : ''}`}>
      <rect width="800" height="500" fill="#ECE6D8" />
      <rect x="560" y="250" width="200" height="150" rx="18" fill="#C9DDBE" />
      <rect x="590" y="275" width="140" height="100" rx="50" fill="none" stroke="#E9E2CF" strokeWidth="10" />
      <circle cx="60" cy="60" r="34" fill="#C9DDBE" /><circle cx="740" cy="460" r="40" fill="#C9DDBE" /><circle cx="270" cy="470" r="26" fill="#C9DDBE" />
      <path d="M0 220h800M280 0v500M530 0v440M0 440h800" stroke="#FBF8F2" strokeWidth="16" strokeLinecap="round" />
      <path d="M380 440v60" stroke="#FBF8F2" strokeWidth="22" />
      {zones.map((z) => {
        const isSel = z.id === selected; const cx = z.x + z.w / 2; const cy = z.y + z.h / 2;
        const isField = z.id === 'sports-ground'; const isGate = z.id === 'main-gate';
        return (
          <g key={z.id} {...(interactive ? { role: 'button', tabIndex: 0, 'aria-pressed': isSel, 'aria-label': z.name, onClick: () => pick(z.id, cx, cy), onKeyDown: (e: KeyboardEvent) => onKey(e, z.id, cx, cy) } : {})}
            className={interactive ? 'cursor-pointer outline-none [&:focus-visible>rect]:stroke-[#2A6249] [&:focus-visible>rect]:stroke-[4]' : ''}>
            {!isGate && <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={isField ? 18 : 12}
              fill={isSel ? '#DCEBE2' : isField ? 'transparent' : z.id === 'parking' ? '#E2DCCB' : '#DCD2BF'}
              stroke={isSel ? '#1F4D3A' : '#C7BBA3'} strokeWidth={isSel ? 3 : 2} strokeDasharray={z.id === 'parking' ? '6 4' : undefined}
              className={interactive ? 'transition-colors hover:fill-[#E8F0EA]' : ''} />}
            {isGate && <rect x={z.x} y={z.y - 4} width={z.w} height={z.h + 4} fill="transparent" />}
            {!compact && <text x={cx} y={isGate ? 492 : cy + 5} textAnchor="middle" fontSize="14" fontWeight="500" fill="#3D4743" fontFamily="Instrument Sans, sans-serif" pointerEvents="none">{z.name}</text>}
          </g>
        );
      })}
      {pin && (
        <g transform={`translate(${pin.x} ${pin.y})`} aria-hidden>
          {pin.label && <g transform="translate(0 -62)"><rect x={-(pin.label.length * 4.2 + 12)} y="-14" width={pin.label.length * 8.4 + 24} height="26" rx="8" fill="#0F2A1F" />
            <text textAnchor="middle" y="4" fontSize="13" fontWeight="500" fill="#fff" fontFamily="Instrument Sans, sans-serif">{pin.label}</text></g>}
          <path d="M0 0c-1.5-2.2-17-18.6-17-30C-17-40 -9.5-47 0-47s17 7 17 17C17-18.6 1.5-2.2 0 0z" fill="#C98A2B" stroke="#fff" strokeWidth="3" />
          <circle cx="0" cy="-30" r="6.5" fill="#fff" />
        </g>
      )}
    </svg>
  );
}
