import { test, expect } from '@playwright/test';
import { mockKioskApi, asPairedBooth, startSession } from './mockApi';

test('print layout is a single 4x6 page with only the photo', async ({ page }) => {
  await mockKioskApi(page);
  await asPairedBooth(page);
  await page.goto('/kiosk');
  await startSession(page);
  await page.getByRole('button', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Photo strip \(4 shots\).*No frame/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Done' }).click({ timeout: 30_000 });
  await expect(page.locator('#print-sheet img')).toHaveCount(1);
  const pdf = await page.pdf({ preferCSSPageSize: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pages).toBe(1);
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(pdf.toString('latin1'))!;
  expect([Math.round(+box[1]), Math.round(+box[2])]).toEqual([288, 432]); // 4x6 in at 72 pt/in
});
