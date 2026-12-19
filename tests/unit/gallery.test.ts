import { test, expect } from 'vitest';
import { newGalleryId, galleryExpiry } from '@/lib/server/gallery';

test('gallery id is 22 url-safe chars and unique', () => {
  const a = newGalleryId();
  expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(newGalleryId()).not.toBe(a);
});

test('expiry 30 days, demo 24h', () => {
  const s = new Date('2026-12-19T00:00:00Z');
  expect(galleryExpiry(s, false).toISOString()).toBe('2027-01-18T00:00:00.000Z');
  expect(galleryExpiry(s, true).toISOString()).toBe('2026-12-20T00:00:00.000Z');
});
