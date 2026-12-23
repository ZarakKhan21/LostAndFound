import { useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';

/**
 * Frosted-glass metaphor. `src` is always the server-blurred copy.
 * `originalSrc` is only passed when the server says the viewer may see it.
 */
export function ProtectedImage({ src, originalSrc, alt, className = '', showPill = true, rounded = 'rounded-[24px]', reveal = false }:
  { src: string; originalSrc?: string; alt: string; className?: string; showPill?: boolean; rounded?: string; reveal?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const clear = !!originalSrc;
  return (
    <div className={`relative overflow-hidden bg-muted ${rounded} ${className}`}>
      <img src={src} alt={clear ? '' : `${alt} — frosted photo; details stay hidden until the owner proves it’s theirs`} className="absolute inset-0 size-full scale-110 object-cover" loading="lazy" />
      {clear && <img src={originalSrc} alt={alt} onLoad={() => setLoaded(true)} className={`absolute inset-0 size-full object-cover ${reveal ? 'animate-reveal' : ''} ${loaded ? 'opacity-100' : 'opacity-0'}`} />}
      {!clear && <div className="absolute inset-0 bg-white/15" aria-hidden />}
      {showPill && (clear ? (
        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1.5 t-label-s text-success"><LockOpen className="size-4" aria-hidden />Ownership verified</span>
      ) : (
        <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/90 px-3.5 py-2 t-label text-pine shadow-md">
          <Lock className="size-[18px]" aria-hidden />Protected · answer to reveal
        </span>
      ))}
    </div>
  );
}
