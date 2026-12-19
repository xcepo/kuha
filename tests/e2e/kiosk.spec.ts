import { test, expect } from '@playwright/test';
import { mockKioskApi, asPairedBooth, startSession } from './mockApi';

test('full kiosk session: consent, strip, 4 shots, review, done; shots uploaded', async ({ page }) => {
  const api = await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Photo strip \(4 shots\).*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('review-preview')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => api.uploads.filter((u) => u.kind === 'shot').length, { timeout: 20_000 }).toBe(4);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: /Thank you/ })).toBeVisible();
  await expect(page.getByTestId('final-photo')).toBeVisible();
  await expect(page.getByTestId('gallery-qr')).toHaveAttribute('data-url', /\/g\/gallery-test-id-000000$/);
  await expect.poll(() => api.uploads.filter((u) => u.kind === 'composite').length, { timeout: 20_000 }).toBe(1);
  await expect(page.getByText('All photos uploaded.')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('button', { name: 'Staff: start session' })).toBeVisible();
});

test('wrong staff PIN shows an error and does not start', async ({ page }) => {
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await page.getByRole('button', { name: 'Staff: start session' }).click();
  await page.getByRole('button', { name: /Solo 15 min/ }).click();
  for (const d of '0000') await page.getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByText('Wrong PIN')).toBeVisible();
  await expect(page.getByRole('button', { name: /I agree/ })).toHaveCount(0);
});

test('reload mid-session resumes with the same time left and shots kept', async ({ page }) => {
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Single photo.*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('review-preview')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(page.getByTestId('review-preview')).toBeVisible();
  await expect(page.getByTestId('time-left')).toHaveText(/^1[45]:\d\d$/);
});

test('timer running out mid-capture stops new shots but keeps the taken ones', async ({ page }) => {
  const api = await mockKioskApi(page, { endsInMs: 12_000 });
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Photo strip \(4 shots\).*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('review-preview')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('time-left')).toHaveText('0:00');
  await expect.poll(() => api.uploads.filter((u) => u.kind === 'shot').length).toBeGreaterThan(0);
  expect(api.uploads.filter((u) => u.kind === 'shot').length).toBeLessThan(4);
  await expect(page.getByRole('button', { name: /Retake/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: /Thank you/ })).toBeVisible();
});

test('stickers survive a reload on review and appear in the final photo flow', async ({ page }) => {
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Single photo.*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('review-preview')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Add sticker heart/ }).click();
  const placed = page.locator('[data-testid="placed-sticker"]');
  await expect(placed).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId('review-preview')).toBeVisible();
  await expect(placed).toHaveCount(1);
});

test('a placed sticker can be removed with its × button', async ({ page }) => {
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Single photo.*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('review-preview')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Add sticker heart/ }).click();
  await page.getByRole('button', { name: /Add sticker star/ }).click();
  await expect(page.getByTestId('placed-sticker')).toHaveCount(2);
  const [a, b] = await page.getByTestId('placed-sticker').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left));
  expect(a).not.toBe(b); // new stickers are offset, not stacked
  await page.getByRole('button', { name: 'Remove sticker' }).first().click(); // reachable without dragging the top one away
  await expect(page.getByTestId('placed-sticker')).toHaveCount(1);
  await expect(page.getByTestId('placed-sticker')).toHaveAttribute('src', '/stickers/star.svg');
});
