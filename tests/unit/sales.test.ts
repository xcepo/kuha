import { test, expect } from 'vitest';
import { dailySales, manilaDate } from '@/lib/server/sales';

test('a session at 17:30 UTC counts on the next Manila day', () =>
  expect(dailySales([{ started_at: '2026-12-18T17:30:00Z', price_php: 299 }])).toEqual([{ date: '2026-12-19', count: 1, totalPhp: 299 }]));

test('same-day sessions are summed', () =>
  expect(dailySales([
    { started_at: '2026-12-19T01:00:00Z', price_php: 299 },
    { started_at: '2026-12-19T05:00:00Z', price_php: 799 },
  ])).toEqual([{ date: '2026-12-19', count: 2, totalPhp: 1098 }]));

test('days are newest first', () =>
  expect(dailySales([
    { started_at: '2026-12-17T05:00:00Z', price_php: 1 },
    { started_at: '2026-12-19T05:00:00Z', price_php: 2 },
  ]).map((d) => d.date)).toEqual(['2026-12-19', '2026-12-17']));

test('manilaDate formats as YYYY-MM-DD in Asia/Manila', () => expect(manilaDate(new Date('2026-12-31T16:00:00Z'))).toBe('2027-01-01'));

test('manilaDayRange covers Manila midnight to midnight', async () => {
  const { manilaDayRange } = await import('@/lib/server/sales');
  expect(manilaDayRange('2026-12-19')).toEqual({ from: '2026-12-18T16:00:00.000Z', to: '2026-12-19T16:00:00.000Z' });
});
