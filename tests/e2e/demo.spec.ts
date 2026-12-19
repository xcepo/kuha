import { test, expect } from '@playwright/test';
import { mockKioskApi, BOOTH } from './mockApi';

test('demo kiosk: no pairing or PIN, straight to consent, full session to QR', async ({ page }) => {
  const api = await mockKioskApi(page);
  await page.goto('/kiosk/demo');
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /2x2 grid \(4 shots\).*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Done' }).click({ timeout: 30_000 });
  await expect(page.getByTestId('gallery-qr')).toBeVisible();
  await expect.poll(() => api.uploads.length, { timeout: 20_000 }).toBe(5); // 4 shots + composite
});

test('trying the demo leaves a real kiosk pairing untouched', async ({ page }) => {
  await mockKioskApi(page);
  await page.addInitScript((b) => localStorage.setItem('kuha.booth', JSON.stringify(b)), BOOTH);
  await page.goto('/kiosk/demo');
  await expect(page.getByRole('button', { name: /I agree/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kuha.booth'))).toBe(JSON.stringify(BOOTH));
  expect(await page.evaluate(() => localStorage.getItem('kuha.session'))).toBeNull();
});
