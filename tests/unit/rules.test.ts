import { test, expect } from 'vitest';
import { isCronAuthorized, uploadRejection, chunk, demoRateLimited } from '@/lib/server/rules';

test('cron requires the exact bearer secret, and a secret must be configured', () => {
  expect(isCronAuthorized('Bearer s3cret', 's3cret')).toBe(true);
  expect(isCronAuthorized('Bearer wrong', 's3cret')).toBe(false);
  expect(isCronAuthorized(null, 's3cret')).toBe(false);
  expect(isCronAuthorized('Bearer ', '')).toBe(false);
  expect(isCronAuthorized('Bearer undefined', undefined)).toBe(false);
});

const ends = '2026-12-19T10:15:00Z';

const base = { endsAt: ends, nowMs: Date.parse('2026-12-19T10:00:00Z'), existingPhotos: 3, bytes: 2_000_000, isDemo: false };

test('uploads accepted until 1 hour after the session ends', () => {
  expect(uploadRejection({ ...base, nowMs: Date.parse('2026-12-19T11:14:00Z') })).toBeNull();
  expect(uploadRejection({ ...base, nowMs: Date.parse('2026-12-19T11:16:00Z') })).toBe('Session closed');
});

test('at most 30 photos per session, 15 MB each', () => {
  expect(uploadRejection({ ...base, existingPhotos: 29 })).toBeNull();
  expect(uploadRejection({ ...base, existingPhotos: 30 })).toBe('Photo limit reached');
  expect(uploadRejection({ ...base, bytes: 16 * 1024 * 1024 })).toBe('Photo too large');
});

test('demo: at most 6 photos per session, 3 MB each', () => {
  expect(uploadRejection({ ...base, isDemo: true, existingPhotos: 5 })).toBeNull();
  expect(uploadRejection({ ...base, isDemo: true, existingPhotos: 6 })).toBe('Photo limit reached');
  expect(uploadRejection({ ...base, isDemo: true, bytes: 3 * 1024 * 1024 + 1 })).toBe('Photo too large');
});

test('chunk splits into batches', () => expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]));

test('demo sessions limited to 30 per 10 minutes', () => {
  expect(demoRateLimited(29)).toBe(false);
  expect(demoRateLimited(30)).toBe(true);
});
