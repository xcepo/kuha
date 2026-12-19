import { test, expect } from 'vitest';
import { LAYOUTS, coverCrop, type Slot } from '@/lib/kiosk/layouts';

test('strip4 has 4 slots inside 600x1800', () => {
  const l = LAYOUTS.strip4;
  expect([l.width, l.height]).toEqual([600, 1800]);
  expect(l.slots).toHaveLength(4);
  l.slots.forEach((s) => {
    expect(s.x + s.w).toBeLessThanOrEqual(600);
    expect(s.y + s.h).toBeLessThanOrEqual(1800);
  });
});

test('grid2x2 4 slots, single 1 slot, both 1200x1800', () => {
  expect(LAYOUTS.grid2x2.slots).toHaveLength(4);
  expect(LAYOUTS.single.slots).toHaveLength(1);
  expect([LAYOUTS.grid2x2.width, LAYOUTS.grid2x2.height]).toEqual([1200, 1800]);
  expect([LAYOUTS.single.width, LAYOUTS.single.height]).toEqual([1200, 1800]);
});

test('coverCrop keeps slot aspect, centered', () =>
  expect(coverCrop(1920, 1080, { x: 0, y: 0, w: 500, h: 500 })).toEqual({ sx: 420, sy: 0, sw: 1080, sh: 1080 }));

test('coverCrop crops top/bottom for tall source', () =>
  expect(coverCrop(1000, 2000, { x: 0, y: 0, w: 100, h: 100 })).toEqual({ sx: 0, sy: 500, sw: 1000, sh: 1000 }));

const overlaps = (a: Slot, b: Slot) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('slots do not overlap and stay inside canvas', () => {
  for (const l of Object.values(LAYOUTS)) {
    l.slots.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(l.width);
      expect(a.y + a.h).toBeLessThanOrEqual(l.height);
      l.slots.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
    });
  }
});
