import { MockError } from './errors';

/**
 * Browser version of the frosting recipe: downscale hard (destroys detail),
 * blur, then upscale for display. Produces three strengths + a resized original.
 */
const RECIPES = { medium: { width: 56, blur: 2.8 }, strong: { width: 40, blur: 3.2 }, maximum: { width: 24, blur: 3.4 } } as const;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d')! };
}

export async function frostFile(file: File) {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch {
    throw new MockError(415, 'UNSUPPORTED_IMAGE', 'That file isn’t a readable image. Use a JPG, PNG or WebP photo.');
  }
  if (bmp.width < 200 || bmp.height < 200) throw new MockError(422, 'IMAGE_TOO_SMALL', 'That photo is too small — use one at least 200 × 200 pixels.');
  // Original, capped at 1200px (re-encoding also drops EXIF/GPS metadata).
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * scale), H = Math.round(bmp.height * scale);
  const o = canvas(W, H); o.ctx.drawImage(bmp, 0, 0, W, H);
  const original = o.c.toDataURL('image/jpeg', 0.8);
  const previews: Record<string, string> = {};
  for (const [k, r] of Object.entries(RECIPES)) {
    const sw = r.width, sh = Math.max(1, Math.round((H / W) * sw));
    const s = canvas(sw, sh); s.ctx.filter = `blur(${r.blur / 4}px)`; s.ctx.drawImage(o.c, 0, 0, sw, sh);
    const outW = Math.min(800, W), outH = Math.round((outW / W) * H);
    const big = canvas(outW, outH); big.ctx.imageSmoothingQuality = 'high'; big.ctx.filter = `blur(${Math.round(outW / sw * 1.2)}px)`;
    big.ctx.drawImage(s.c, -outW * 0.05, -outH * 0.05, outW * 1.1, outH * 1.1);
    previews[k] = big.c.toDataURL('image/jpeg', 0.7);
  }
  bmp.close();
  return { original, previews, width: W, height: H };
}
