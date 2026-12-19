import { test, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { hashSecret, verifySecret, parseBoothAuth } from '@/lib/server/boothAuth';

test('verifySecret rejects wrong pin', async () => {
  const h = await hashSecret('1234');
  expect(await verifySecret('1234', h)).toBe(true);
  expect(await verifySecret('0000', h)).toBe(false);
});

test('verifySecret is false for a missing hash', async () => expect(await verifySecret('1234', null)).toBe(false));

test('parseBoothAuth reads "Bearer <boothId>.<token>"', () => {
  const r = new Request('http://x', { headers: { authorization: 'Bearer 7f1c1d2e-0000-4000-8000-000000000001.secret-token' } });
  expect(parseBoothAuth(r)).toEqual({ boothId: '7f1c1d2e-0000-4000-8000-000000000001', token: 'secret-token' });
});

test('parseBoothAuth rejects malformed headers', () => {
  expect(parseBoothAuth(new Request('http://x'))).toBeNull();
  expect(parseBoothAuth(new Request('http://x', { headers: { authorization: 'Bearer nodot' } }))).toBeNull();
  expect(parseBoothAuth(new Request('http://x', { headers: { authorization: 'Bearer not-a-uuid.tok' } }))).toBeNull();
});
