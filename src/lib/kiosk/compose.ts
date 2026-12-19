import { LAYOUTS, coverCrop, type Preset } from './layouts';

export type Sticker = { img: ImageBitmap; x: number; y: number; w: number; h: number };

export const FILTERS = [
  { id: 'none', label: 'Normal', css: 'none' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1)' },
  { id: 'sepia', label: 'Vintage', css: 'sepia(0.6)' },
  { id: 'pop', label: 'Pop', css: 'contrast(1.2) saturate(1.3)' },
] as const;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('canvas export failed'))), 'image/jpeg', 0.92));
}

/** Shots into slots (filtered), then the frame PNG, then stickers on top. Mirrors the browser canvas; covered by e2e. */
export async function composite(
  shots: ImageBitmap[],
  preset: Preset,
  frame: ImageBitmap | null,
  filter: string,
  stickers: Sticker[] = [],
): Promise<Blob> {
  const layout = LAYOUTS[preset];
  const c = canvas(layout.width, layout.height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.filter = filter;
  layout.slots.forEach((slot, i) => {
    const shot = shots[i];
    if (!shot) return;
    const { sx, sy, sw, sh } = coverCrop(shot.width, shot.height, slot);
    ctx.drawImage(shot, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
  });
  ctx.filter = 'none';
  if (frame) ctx.drawImage(frame, 0, 0, c.width, c.height);
  stickers.forEach((s) => ctx.drawImage(s.img, s.x, s.y, s.w, s.h));
  return toJpeg(c);
}

/** 4x6 print sheet: strips are printed two side by side (cut in half); 4x6 layouts unchanged. */
export async function printSheet(compositeJpeg: Blob, preset: Preset): Promise<Blob> {
  if (preset !== 'strip4') return compositeJpeg;
  const img = await createImageBitmap(compositeJpeg);
  const c = canvas(1200, 1800);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 600, 1800);
  ctx.drawImage(img, 600, 0, 600, 1800);
  return toJpeg(c);
}
