import { test, expect } from 'vitest';
import { validatePin, validatePackage, newPairCode, validateFrameFile } from '@/lib/dashboard/validate';

test('PIN must be 4-6 digits', () => {
  expect(validatePin('12a4')).toBe('PIN must be 4 to 6 digits');
  expect(validatePin('123')).toBe('PIN must be 4 to 6 digits');
  expect(validatePin('1234567')).toBe('PIN must be 4 to 6 digits');
  expect(validatePin('1234')).toBeNull();
  expect(validatePin('123456')).toBeNull();
});

const pkg = { name: 'Solo', minutes: 15, pricePhp: 299, retakeLimit: 2, prints: 1 };

test('package minutes must be 1-120', () => {
  expect(validatePackage({ ...pkg, minutes: 0 })).toBe('Minutes must be 1 to 120');
  expect(validatePackage({ ...pkg, minutes: 121 })).toBe('Minutes must be 1 to 120');
  expect(validatePackage(pkg)).toBeNull();
});

test('package needs a name, non-negative whole numbers', () => {
  expect(validatePackage({ ...pkg, name: '  ' })).toBe('Name is required');
  expect(validatePackage({ ...pkg, pricePhp: -1 })).toBe('Price, retakes and prints must be 0 or more');
  expect(validatePackage({ ...pkg, prints: 1.5 })).toBe('Price, retakes and prints must be 0 or more');
});

test('pair code is 6 chars without look-alikes (no I, O, 0, 1)', () => {
  for (let i = 0; i < 200; i++) expect(newPairCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
});

test('frame must be a PNG under 5 MB', () => {
  expect(validateFrameFile({ type: 'image/jpeg', size: 10 })).toBe('Frame must be a PNG with a transparent area for the photos');
  expect(validateFrameFile({ type: 'image/png', size: 6 * 1024 * 1024 })).toBe('Frame must be under 5 MB');
  expect(validateFrameFile({ type: 'image/png', size: 1000 })).toBeNull();
});

test('pngSize reads width/height from the PNG header', async () => {
  const { pngSize } = await import('@/lib/dashboard/validate');
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
  header.writeUInt32BE(1200, 16);
  header.writeUInt32BE(1800, 20);
  expect(pngSize(header)).toEqual({ width: 1200, height: 1800 });
  expect(pngSize(Buffer.from('not a png at all, really not'))).toBeNull();
});
