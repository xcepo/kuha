export type Slot = { x: number; y: number; w: number; h: number };
export type Preset = 'strip4' | 'grid2x2' | 'single';
export type Layout = { width: number; height: number; slots: Slot[]; label: string };

// 300 dpi: 2x6 strip = 600x1800, 4x6 = 1200x1800. Bottom space is left for the frame's branding.
export const LAYOUTS: Record<Preset, Layout> = {
  strip4: {
    label: 'Photo strip (4 shots)',
    width: 600,
    height: 1800,
    slots: [30, 410, 790, 1170].map((y) => ({ x: 30, y, w: 540, h: 360 })),
  },
  grid2x2: {
    label: '2x2 grid (4 shots)',
    width: 1200,
    height: 1800,
    slots: [60, 790].flatMap((y) => [60, 615].map((x) => ({ x, y, w: 525, h: 700 }))),
  },
  single: {
    label: 'Single photo',
    width: 1200,
    height: 1800,
    slots: [{ x: 60, y: 60, w: 1080, h: 1440 }],
  },
};

/** Largest centered source rectangle with the slot's aspect ratio (no stretching). */
export function coverCrop(srcW: number, srcH: number, slot: Slot) {
  const target = slot.w / slot.h;
  if (srcW / srcH > target) {
    const sw = Math.round(srcH * target);
    return { sx: Math.round((srcW - sw) / 2), sy: 0, sw, sh: srcH };
  }
  const sh = Math.round(srcW / target);
  return { sx: 0, sy: Math.round((srcH - sh) / 2), sw: srcW, sh };
}
