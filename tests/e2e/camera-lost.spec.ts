import { test, expect } from '@playwright/test';
import { mockKioskApi, asPairedBooth, startSession } from './mockApi';

  test('camera unplugged mid-session shows the call-staff screen', async ({ page }) => {
    await mockKioskApi(page);
    await asPairedBooth(page);
    await page.goto('/kiosk');
    await startSession(page);
    await page.getByRole('button', { name: /I agree/ }).click();
    await page.getByRole('button', { name: /Photo strip \(4 shots\).*No frame/ }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await page.evaluate(() => {
      const track = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0];
      track.stop();
      track.dispatchEvent(new Event('ended')); // what the browser fires when a device is unplugged
    });
    await expect(page.getByRole('heading', { name: 'Camera not available' })).toBeVisible();
  });

test('permission prompt never answered: call-staff screen after 15 s', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
  });
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Single photo.*No frame/ }).click();
  await expect(page.getByText('Starting camera…')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Camera not available' })).toBeVisible({ timeout: 20_000 });
});
