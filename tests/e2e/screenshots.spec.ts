import { test } from '@playwright/test';
import { mockKioskApi } from './mockApi';

// README screenshots. Run: SCREENSHOTS=1 npx playwright test screenshots --trace off
test.skip(!process.env.SCREENSHOTS, 'only when SCREENSHOTS=1');
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

test('readme screenshots', async ({ page }) => {
  await mockKioskApi(page);
  await page.route('**/api/kiosk/config', (r) =>
    r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        serverNow: Date.now(),
        booth: { name: 'Demo Booth', studios: { name: 'Demo Studio', is_demo: true } },
        packages: [],
        frames: [
          { id: 'f1', name: 'Sunset strip', preset: 'strip4', url: '/demo-frames/sunset-strip.png' },
          { id: 'f2', name: 'Barkada grid', preset: 'grid2x2', url: '/demo-frames/barkada-grid.png' },
          { id: 'f3', name: 'Polaroid', preset: 'single', url: '/demo-frames/polaroid.png' },
        ],
      }),
    }));
  await page.goto('/kiosk/demo');
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.screenshot({ path: 'docs/screenshots/kiosk-layouts.png' });
  await page.getByRole('button', { name: /Barkada grid/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByTestId('review-preview').waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Pop' }).click();
  await page.getByRole('button', { name: /Add sticker heart/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screenshots/kiosk-review.png' });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByTestId('gallery-qr').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screenshots/kiosk-done.png' });
});
