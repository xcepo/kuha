# Kuha Self-Photo Studio System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser kiosk that runs a self-photo session (timer, capture, compose, print, QR gallery) plus an owner dashboard, deployable free with a no-signup demo.

**Architecture:** One Next.js app. Pure logic (timer, layout/compose, upload queue) lives in `src/lib/kiosk/` with unit tests; UI routes call it. Supabase holds data, auth and photos; the server is the authority for session end time, PINs and booth tokens. Kiosk writes photos to IndexedDB first and uploads through a retrying queue.

**Tech Stack:** Next.js (App Router) + TypeScript, Supabase (Postgres, Auth, Storage, `@supabase/ssr`), Vitest + `fake-indexeddb`, Playwright, `idb-keyval`, `qrcode`, `bcryptjs`, Vercel (hosting + cron).

**Spec:** `docs/superpowers/specs/2026-12-19-kuha-photobooth-design.md`

## Global Constraints

- Print canvas: 300 dpi. 4x6 = **1200x1800 px**; 2x6 strip = **600x1800 px**, printed 2-up on 4x6.
- Timer warnings at **5 min and 1 min** remaining; extend only with staff PIN.
- Gallery id: 128-bit random, URL-safe; gallery expires **30 days** after session (demo: **24 h**); gallery pages send `noindex`.
- Privacy consent screen (RA 10173) before first capture; cannot be skipped.
- Storage bucket `photos` is **private**; gallery serves signed URLs.
- PINs and booth tokens stored only as bcrypt hashes.
- All tables use row-level security scoped to `studio_id`.
- Out of scope: booking, DSLR tethering, payment processing, subscription billing, native apps.
- Playwright always runs with `--trace off`.

## Review Focus

1. **Camera denied or missing** → kiosk shows "Camera not available, call staff" screen, never a blank preview. (Task 6)
2. **Kiosk reloaded mid-session** → session resumes with the same remaining time and already-taken shots. (Tasks 2, 6)
3. **Kiosk clock wrong** → remaining time uses server time offset, not the device clock. (Task 2)
4. **Timer hits 0 mid-countdown** → no new shots; shots already taken can still be printed and QR'd. (Tasks 2, 6)
5. **Upload retried after a lost response** → no duplicate photos (upload keyed by photo id, upsert). (Task 4)

---

### Task 1: Scaffold, schema, test tooling

**Files:**
- Create: Next.js app at repo root (`npx create-next-app@latest . --ts --app --src-dir --eslint --no-tailwind` or with Tailwind, builder's choice)
- Create: `supabase/migrations/0001_init.sql`
- Create: `vitest.config.ts`, `playwright.config.ts`, `.env.example`
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`
- Test: `tests/unit/smoke.test.ts`

**Interfaces:**
- Produces: tables
  - `studios(id uuid pk, name text, is_demo bool default false, created_at)`
  - `members(studio_id fk, user_id fk auth.users, role text check in ('owner','staff'))`
  - `booths(id uuid pk, studio_id fk, name, pair_code text unique, token_hash text, staff_pin_hash text, last_seen_at timestamptz)`
  - `frames(id, studio_id, name, image_path text, preset text check in ('strip4','grid2x2','single'))`
  - `packages(id, studio_id, name, minutes int, price_php int, retake_limit int, prints int)`
  - `sessions(id uuid pk, studio_id, booth_id, package_id, gallery_id text unique, started_at, ends_at timestamptz, price_php int, expires_at timestamptz)`
  - `photos(id uuid pk /* generated on kiosk */, session_id fk, kind text check in ('shot','composite'), path text, created_at)`
- Produces: `createServerClient(): SupabaseClient`, `createBrowserClient(): SupabaseClient`, `createServiceClient(): SupabaseClient` (service role, server-only)

- [ ] **Step 1:** `git init`, scaffold app, add deps listed in Tech Stack, `npm i -D vitest fake-indexeddb @playwright/test`.
- [ ] **Step 2:** Write `0001_init.sql` with the tables above, RLS on every table (policy: `studio_id in (select studio_id from members where user_id = auth.uid())`; `sessions`/`photos` writes go through service-role API routes), private bucket `photos`.
- [ ] **Step 3:** Smoke test `expect(1 + 1).toBe(2)`; run `npx vitest run` → PASS.
- [ ] **Step 4:** `supabase db reset` (local) applies migration without error.
- [ ] **Step 5:** Commit `chore: scaffold app, schema, test tooling`.

### Task 2: Session timer logic

**Files:**
- Create: `src/lib/kiosk/timer.ts`
- Test: `tests/unit/timer.test.ts`

**Interfaces:**
- Produces:
  - `type TimerState = { remainingMs: number; warning: 'none' | '5min' | '1min'; ended: boolean }`
  - `getTimerState(endsAt: string, serverNowMs: number): TimerState`
  - `serverNow(offsetMs: number, deviceNowMs = Date.now()): number`
  - `computeOffset(serverDateHeaderMs: number, requestStartMs: number, responseEndMs: number): number` (offset = server − midpoint of request)
  - `canCapture(state: TimerState): boolean`

- [ ] **Step 1: Failing tests**

```ts
const end = '2026-12-19T10:15:00Z', t = (iso: string) => Date.parse(iso);
test('remaining time', () => expect(getTimerState(end, t('2026-12-19T10:05:00Z')).remainingMs).toBe(600_000));
test('5 min warning', () => expect(getTimerState(end, t('2026-12-19T10:10:00Z')).warning).toBe('5min'));
test('1 min warning', () => expect(getTimerState(end, t('2026-12-19T10:14:30Z')).warning).toBe('1min'));
test('ended clamps to 0 and blocks capture', () => {
  const s = getTimerState(end, t('2026-12-19T10:16:00Z'));
  expect(s).toEqual({ remainingMs: 0, warning: '1min', ended: true });
  expect(canCapture(s)).toBe(false);
});
test('device clock 1h fast is corrected', () =>
  expect(serverNow(computeOffset(1_000_000, 3_600_000 + 999_900, 3_600_000 + 1_000_100), 3_600_000 + 1_000_100)).toBe(1_000_100));
```

- [ ] **Step 2:** `npx vitest run tests/unit/timer.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement the functions in `timer.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: session timer logic`.

### Task 3: Layout presets and composition

**Files:**
- Create: `src/lib/kiosk/layouts.ts`, `src/lib/kiosk/compose.ts`
- Test: `tests/unit/layouts.test.ts`

**Interfaces:**
- Produces:
  - `type Slot = { x: number; y: number; w: number; h: number }`
  - `type Preset = 'strip4' | 'grid2x2' | 'single'`
  - `LAYOUTS: Record<Preset, { width: number; height: number; slots: Slot[] }>` (strip4 600x1800, others 1200x1800)
  - `coverCrop(srcW: number, srcH: number, slot: Slot): { sx: number; sy: number; sw: number; sh: number }` (center crop, no stretching)
  - `type Sticker = { img: ImageBitmap; x: number; y: number; w: number; h: number }` (canvas coordinates)
  - `composite(shots: ImageBitmap[], preset: Preset, frame: ImageBitmap | null, filter: string, stickers: Sticker[] = []): Promise<Blob>` (canvas: shots into slots with `ctx.filter`, then frame PNG, then stickers on top; JPEG 0.92)
  - `printSheet(composite: Blob, preset: Preset): Promise<Blob>` (strip4 → two copies side by side on 1200x1800; others unchanged)

- [ ] **Step 1: Failing tests**

```ts
test('strip4 has 4 slots inside 600x1800', () => {
  const l = LAYOUTS.strip4; expect(l.slots).toHaveLength(4);
  l.slots.forEach(s => { expect(s.x + s.w).toBeLessThanOrEqual(600); expect(s.y + s.h).toBeLessThanOrEqual(1800); });
});
test('grid2x2 4 slots, single 1 slot, both 1200x1800', () => {
  expect(LAYOUTS.grid2x2.slots).toHaveLength(4); expect(LAYOUTS.single.slots).toHaveLength(1);
  expect([LAYOUTS.single.width, LAYOUTS.single.height]).toEqual([1200, 1800]);
});
test('coverCrop keeps slot aspect, centered', () =>
  expect(coverCrop(1920, 1080, { x: 0, y: 0, w: 500, h: 500 })).toEqual({ sx: 420, sy: 0, sw: 1080, sh: 1080 }));
test('slots do not overlap', () => { /* pairwise rectangle intersection check for every preset */ });
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `layouts.ts` (pure) and `compose.ts` (canvas; covered by the E2E in Task 10, not unit tests).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: layout presets and composition`.

### Task 4: Offline photo store and upload queue

**Files:**
- Create: `src/lib/kiosk/uploadQueue.ts`, `src/app/api/kiosk/upload/route.ts`
- Test: `tests/unit/uploadQueue.test.ts`

**Interfaces:**
- Consumes: booth token auth from Task 5 (`requireBooth(req)`); until Task 5 lands, the route is written against that signature.
- Produces:
  - `type QueuedPhoto = { id: string; sessionId: string; kind: 'shot' | 'composite'; blob: Blob }`
  - `enqueue(p: QueuedPhoto): Promise<void>` (writes to IndexedDB via `idb-keyval`)
  - `pending(sessionId?: string): Promise<QueuedPhoto[]>`
  - `flush(upload: (p: QueuedPhoto) => Promise<void>): Promise<{ uploaded: number; failed: number }>` (removes an item only after `upload` resolves)
  - `startAutoFlush(upload, intervalMs = 10_000): () => void` (also flushes on `online` event; returns stop fn)
  - `POST /api/kiosk/upload` (multipart: `id, sessionId, kind, file`) → uploads to `photos/{studioId}/{sessionId}/{id}.jpg` with `upsert: true`, upserts `photos` row on `id`.

- [ ] **Step 1: Failing tests** (`import 'fake-indexeddb/auto'`)

```ts
test('item stays queued when upload fails', async () => {
  await enqueue(photo('a'));
  expect(await flush(async () => { throw new Error('offline'); })).toEqual({ uploaded: 0, failed: 1 });
  expect(await pending()).toHaveLength(1);
});
test('item removed after success', async () => {
  await enqueue(photo('a')); await flush(async () => {});
  expect(await pending()).toHaveLength(0);
});
test('re-enqueue same id does not duplicate', async () => {
  await enqueue(photo('a')); await enqueue(photo('a'));
  expect(await pending()).toHaveLength(1);
});
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement queue + route (upsert keyed by photo id = Review Focus #5).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: offline photo queue and upload route`.

### Task 5: Booth pairing, staff PIN, session API

**Files:**
- Create: `src/lib/server/boothAuth.ts`, `src/lib/server/gallery.ts`
- Create: `src/app/api/kiosk/pair/route.ts`, `src/app/api/kiosk/session/route.ts`, `src/app/api/kiosk/session/[id]/extend/route.ts`, `src/app/api/kiosk/session/[id]/route.ts`
- Test: `tests/unit/gallery.test.ts`, `tests/unit/boothAuth.test.ts`

**Interfaces:**
- Produces:
  - `newGalleryId(): string` (16 random bytes, base64url, 22 chars)
  - `galleryExpiry(startedAt: Date, isDemo: boolean): Date` (+30 days / +24 h)
  - `hashSecret(s: string): Promise<string>`, `verifySecret(s: string, hash: string): Promise<boolean>` (bcryptjs)
  - `requireBooth(req: Request): Promise<{ boothId: string; studioId: string }>` (reads `Authorization: Bearer <boothId>.<token>`, verifies hash, updates `last_seen_at`; throws 401)
  - `POST /api/kiosk/pair {pairCode}` → `{ boothId, token }` (one-time; new token hash replaces old; pair_code cleared)
  - `POST /api/kiosk/session {pin, packageId}` → `{ sessionId, galleryId, endsAt, retakeLimit, prints }` (wrong PIN → 403; `ends_at = now() + minutes`, computed on the server)
  - `POST /api/kiosk/session/[id]/extend {pin, minutes}` → `{ endsAt }`
  - `GET /api/kiosk/session/[id]` → `{ endsAt, ... }` (for resume after reload)
  - All kiosk responses include `Date` header (used by `computeOffset`).

- [ ] **Step 1: Failing tests**

```ts
test('gallery id is 22 url-safe chars and unique', () => {
  const a = newGalleryId(); expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/); expect(newGalleryId()).not.toBe(a);
});
test('expiry 30 days, demo 24h', () => {
  const s = new Date('2026-12-19T00:00:00Z');
  expect(galleryExpiry(s, false).toISOString()).toBe('2027-01-18T00:00:00.000Z');
  expect(galleryExpiry(s, true).toISOString()).toBe('2026-12-20T00:00:00.000Z');
});
test('verifySecret rejects wrong pin', async () => {
  const h = await hashSecret('1234'); expect(await verifySecret('1234', h)).toBe(true); expect(await verifySecret('0000', h)).toBe(false);
});
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement helpers and routes (service-role client, scoped by `requireBooth().studioId`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: booth pairing, staff PIN, session API`.

### Task 6: Kiosk capture flow

**Files:**
- Create: `src/app/kiosk/[boothId]/page.tsx` and components in `src/app/kiosk/[boothId]/_components/` (`PairScreen`, `IdleScreen`, `ConsentScreen`, `LayoutPicker`, `CameraStage`, `Review`, `TimerBar`, `NoCamera`)
- Create: `src/lib/kiosk/sessionStore.ts`
- Test: `tests/unit/sessionStore.test.ts`

**Interfaces:**
- Consumes: Task 2 timer, Task 3 `LAYOUTS`/`composite`, Task 4 `enqueue`/`startAutoFlush`, Task 5 APIs.
- Produces:
  - `type KioskStep = 'pair' | 'idle' | 'consent' | 'layout' | 'capture' | 'review' | 'done' | 'nocamera'`
  - `sessionStore`: `save(s: { sessionId, galleryId, endsAt, preset, shotIds: string[], retakesUsed: number })`, `load(): ... | null`, `clear()` (localStorage, key `kuha.session`)
  - State machine: idle → (staff PIN + package) → consent → layout → capture (N shots per preset, 3-2-1 countdown each) → review (retake one shot while `retakesUsed < retakeLimit` and `canCapture`; pick a filter from `none, grayscale(1), sepia(0.6), contrast(1.2) saturate(1.3)`; drag stickers from `public/stickers/*.png`) → done (Task 7).
  - Camera: `getUserMedia({ video: { width: { ideal: 3840 }, height: { ideal: 2160 } } })`; capture via `ImageCapture.grabFrame()` fallback to drawing the `<video>` onto a canvas. Each shot `enqueue`d immediately with `crypto.randomUUID()` id.

- [ ] **Step 1: Failing tests** for `sessionStore` (save → load round-trip; `clear` → `load()` is null; `load()` returns null for a session whose `endsAt` is more than 1 hour past).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement store; build screens. On mount: if `load()` returns a session, `GET /api/kiosk/session/[id]` and resume at the saved step (Review Focus #2). Camera error (`NotAllowedError`, `NotFoundError`) → `nocamera` step (Review Focus #1). When `ended`, hide shutter but allow going to done (Review Focus #4).
- [ ] **Step 4:** Run unit tests → PASS; manually run a session in the browser with a webcam.
- [ ] **Step 5:** Commit `feat: kiosk capture flow`.

### Task 7: Print, QR and gallery

**Files:**
- Create: `src/app/kiosk/[boothId]/_components/DoneScreen.tsx`, `src/app/kiosk/print.css`
- Create: `src/app/g/[galleryId]/page.tsx`
- Test: `tests/unit/galleryPage.test.ts`

**Interfaces:**
- Consumes: Task 3 `composite`/`printSheet`, Task 4 `enqueue`, Task 5 gallery helpers.
- Produces:
  - Done screen: builds composite, `enqueue`s it as `kind: 'composite'`, shows QR (`qrcode` → `${origin}/g/${galleryId}`), "Print" button opens `window.print()` on the print sheet `prints` times max; `@page { size: 4in 6in; margin: 0 }`.
  - `loadGallery(galleryId: string, now: Date): Promise<{ status: 'ok'; photos: { url: string; kind: string }[] } | { status: 'expired' } | { status: 'notfound' }>` in `src/lib/server/gallery.ts` (signed URLs, 1 h).
  - Gallery page: `export const metadata = { robots: { index: false, follow: false } }`; shows photos + download buttons; "Photos are still uploading, refresh in a minute" when session exists but has 0 photos; "This gallery has expired" when expired.

- [ ] **Step 1: Failing tests** for `loadGallery` with a mocked Supabase client: expired → `{status:'expired'}`; unknown id → `notfound`; valid → `ok` with signed URLs.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS; print preview in Chromium shows a 4x6 page.
- [ ] **Step 5:** Commit `feat: print, QR and gallery`.

### Task 8: Owner dashboard (auth, booths, frames, packages)

**Files:**
- Create: `src/app/(auth)/login/page.tsx`, `src/middleware.ts`
- Create: `src/app/dashboard/{page,booths/page,frames/page,packages/page}.tsx`, `src/app/dashboard/actions.ts`
- Test: `tests/unit/actions.test.ts`

**Interfaces:**
- Produces server actions (all check membership via RLS client):
  - `createBooth(name: string, staffPin: string): Promise<{ pairCode: string }>` (6-char code, A–Z/2–9; PIN must be 4–6 digits)
  - `resetPairCode(boothId: string): Promise<{ pairCode: string }>`
  - `uploadFrame(form: FormData /* name, preset, file: PNG */): Promise<void>` (rejects non-PNG; warns if aspect ≠ preset canvas)
  - `upsertPackage(p: { id?: string; name: string; minutes: number; pricePhp: number; retakeLimit: number; prints: number }): Promise<void>` (minutes 1–120, price ≥ 0)
  - Signup creates a studio and an `owner` member row.

- [ ] **Step 1: Failing tests** for validation: PIN `'12a4'` rejected, `'1234'` accepted; minutes `0` and `121` rejected; pair code matches `/^[A-HJ-NP-Z2-9]{6}$/`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement pages and actions; booth list shows "online" if `last_seen_at` < 2 min ago.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: owner dashboard`.

### Task 9: Sessions and sales

**Files:**
- Create: `src/app/dashboard/sessions/page.tsx`, `src/lib/server/sales.ts`
- Test: `tests/unit/sales.test.ts`

**Interfaces:**
- Produces: `dailySales(sessions: { started_at: string; price_php: number }[], tz = 'Asia/Manila'): { date: string; count: number; totalPhp: number }[]` (grouped by Manila date, newest first)

- [ ] **Step 1: Failing test:** a session at `2026-12-18T17:30:00Z` counts on `2026-12-19` (Manila); two sessions ₱299 + ₱799 same day → `{count: 2, totalPhp: 1098}`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement + page (date picker, table of sessions with package, price, photo count, gallery link).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: sessions and daily sales`.

### Task 10: Demo mode, E2E, deploy

**Files:**
- Create: `supabase/seed.sql` (Demo Studio, `is_demo = true`, 1 booth, 3 frames, packages "Solo 15 min ₱299", "Barkada 30 min ₱799")
- Create: `src/app/page.tsx` (landing: what it is, "Try the kiosk", "Try the dashboard", pricing ₱ per booth/month as display only)
- Create: `src/app/api/cron/demo-reset/route.ts`, `vercel.json` (cron daily)
- Create: `README.md` (what it is, architecture, how offline upload and the timer authority work, how to run, screenshots)
- Test: `tests/e2e/kiosk.spec.ts`

**Interfaces:**
- Produces:
  - Demo kiosk route `/kiosk/demo`: no pairing, no PIN, auto-starts "Solo 15 min" on the demo booth via `POST /api/kiosk/demo-session` (rate-limited: 1 per IP per minute).
  - Demo dashboard: signs in as a read-only demo member (`role = 'staff'`; actions refuse writes when `studio.is_demo`).
  - Cron (`Authorization: Bearer ${CRON_SECRET}`) deletes demo sessions/photos older than 24 h and expired galleries for all studios (storage objects + rows).

- [ ] **Step 1: Failing E2E** (Chromium launched with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`): open `/kiosk/demo` → accept consent → pick `strip4` → wait for 4 shots → finish → QR visible → open gallery URL → at least 1 image within 30 s. Second test: launched without fake media and permission denied → "Camera not available" text visible.
- [ ] **Step 2:** `npx playwright test --trace off` → FAIL.
- [ ] **Step 3:** Implement demo route, seed, cron, landing, README.
- [ ] **Step 4:** `npx vitest run && npx playwright test --trace off` → all PASS.
- [ ] **Step 5:** Deploy: create Supabase project, run migrations + seed, set env vars on Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`), deploy, run the E2E against the live URL.
- [ ] **Step 6:** Commit `feat: demo mode, e2e, deploy`.
