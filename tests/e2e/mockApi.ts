import type { Page } from '@playwright/test';

export const BOOTH = { boothId: '7f1c1d2e-0000-4000-8000-000000000001', token: 'test-token' };
const SESSION_ID = '7f1c1d2e-0000-4000-8000-0000000000aa';

/** Stands in for the Supabase-backed kiosk API so the kiosk UI can be tested without a database. */
export async function mockKioskApi(page: Page, opts: { minutes?: number; endsInMs?: number } = {}) {
  const uploads: { id: string; kind: string }[] = [];
  let endsAt = '';
  const reply = (body: object, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify({ ...body, serverNow: Date.now() }) });
  const session = () => ({ sessionId: SESSION_ID, galleryId: 'gallery-test-id-000000', endsAt, retakeLimit: 1, prints: 1, packageName: 'Solo' });

  await page.route('**/api/kiosk/config', (r) =>
    r.fulfill(reply({
      booth: { name: 'Booth 1', studios: { name: 'Test Studio', is_demo: false } },
      packages: [{ id: 'pkg-1', name: 'Solo 15 min', minutes: opts.minutes ?? 15, price_php: 299, retake_limit: 1, prints: 1 }],
      frames: [],
    })));
  await page.route('**/api/kiosk/session', async (r) => {
    const { pin } = r.request().postDataJSON();
    if (pin !== '1234') return r.fulfill(reply({ error: 'Wrong PIN' }, 403));
    endsAt = new Date(Date.now() + (opts.endsInMs ?? (opts.minutes ?? 15) * 60_000)).toISOString();
    return r.fulfill(reply(session()));
  });
  await page.route('**/api/kiosk/demo-session', (r) => {
    endsAt = new Date(Date.now() + (opts.endsInMs ?? 15 * 60_000)).toISOString();
    return r.fulfill(reply({ booth: { boothId: '00000000-0000-4000-8000-00000000d001', token: 'public-demo-booth' }, session: session() }));
  });
  await page.route(`**/api/kiosk/session/${SESSION_ID}`, (r) => r.fulfill(reply(session())));
  await page.route('**/api/kiosk/upload', async (r) => {
    const body = r.request().postDataBuffer()?.toString('latin1') ?? '';
    const field = (n: string) => new RegExp(`name="${n}"\\r\\n\\r\\n([^\\r]*)`).exec(body)?.[1] ?? '';
    uploads.push({ id: field('id'), kind: field('kind') });
    return r.fulfill(reply({ ok: true }));
  });
  return { uploads };
}

export async function asPairedBooth(page: Page) {
  await page.addInitScript((b) => localStorage.setItem('kuha.booth', JSON.stringify(b)), BOOTH);
}

export async function startSession(page: Page) {
  await page.getByRole('button', { name: 'Staff: start session' }).click();
  await page.getByRole('button', { name: /Solo 15 min/ }).click();
  for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'OK' }).click();
}
