import { test, expect } from 'vitest';
import { getTimerState, serverNow, computeOffset, canCapture } from '@/lib/kiosk/timer';

const end = '2026-12-19T10:15:00Z';
const t = (iso: string) => Date.parse(iso);

test('remaining time', () => expect(getTimerState(end, t('2026-12-19T10:05:00Z')).remainingMs).toBe(600_000));
test('no warning with more than 5 min left', () => expect(getTimerState(end, t('2026-12-19T10:05:00Z')).warning).toBe('none'));
test('5 min warning', () => expect(getTimerState(end, t('2026-12-19T10:10:00Z')).warning).toBe('5min'));
test('1 min warning', () => expect(getTimerState(end, t('2026-12-19T10:14:30Z')).warning).toBe('1min'));
test('ended clamps to 0 and blocks capture', () => {
  const s = getTimerState(end, t('2026-12-19T10:16:00Z'));
  expect(s).toEqual({ remainingMs: 0, warning: '1min', ended: true });
  expect(canCapture(s)).toBe(false);
});
test('running timer allows capture', () => expect(canCapture(getTimerState(end, t('2026-12-19T10:05:00Z')))).toBe(true));
test('device clock 1h fast is corrected', () =>
  expect(serverNow(computeOffset(1_000_000, 3_600_000 + 999_900, 3_600_000 + 1_000_100), 3_600_000 + 1_000_100)).toBe(1_000_100));
