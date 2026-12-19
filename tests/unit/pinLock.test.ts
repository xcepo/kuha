import { test, expect } from 'vitest';
import { isPinLocked, afterPinAttempt } from '@/lib/server/pinLock';

const now = new Date('2026-12-19T10:00:00Z');

test('success resets failures', () => expect(afterPinAttempt(true, 3, now)).toEqual({ pin_failures: 0, pin_locked_until: null }));
test('4th failure counts but does not lock', () => expect(afterPinAttempt(false, 3, now)).toEqual({ pin_failures: 4, pin_locked_until: null }));
test('5th failure locks for 5 minutes', () =>
  expect(afterPinAttempt(false, 4, now)).toEqual({ pin_failures: 0, pin_locked_until: '2026-12-19T10:05:00.000Z' }));
test('locked until a future time', () => {
  expect(isPinLocked('2026-12-19T10:05:00.000Z', now)).toBe(true);
  expect(isPinLocked('2026-12-19T09:59:00.000Z', now)).toBe(false);
  expect(isPinLocked(null, now)).toBe(false);
});
