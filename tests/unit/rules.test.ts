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

test('uploads accepted until 1 hour after the session ends', () => {
  expect(uploadRejection(ends, Date.parse('2026-12-19T11:14:00Z'), 3)).toBeNull();
  expect(uploadRejection(ends, Date.parse('2026-12-19T11:16:00Z'), 3)).toBe('Session closed');
});

test('at most 30 photos per session', () => {
  expect(uploadRejection(ends, Date.parse('2026-12-19T10:00:00Z'), 29)).toBeNull();
  expect(uploadRejection(ends, Date.parse('2026-12-19T10:00:00Z'), 30)).toBe('Photo limit reached');
});

test('chunk splits into batches', () => expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]));

test('demo sessions limited to 30 per 10 minutes', () => {
  expect(demoRateLimited(29)).toBe(false);
  expect(demoRateLimited(30)).toBe(true);
});
