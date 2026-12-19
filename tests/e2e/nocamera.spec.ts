import { test, expect } from '@playwright/test';
import { mockKioskApi, asPairedBooth, startSession } from './mockApi';

test.use({ permissions: [], launchOptions: { args: [] } });

test('camera denied shows a call-staff screen, not a blank preview', async ({ page, context }) => {
  await context.clearPermissions();
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Single photo.*No frame/ }).click();
  await expect(page.getByRole('heading', { name: 'Camera not available' })).toBeVisible();
});
