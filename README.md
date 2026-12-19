# Kuha: self-photo studio system

Kiosk and dashboard software for mall self-photo studios. A browser kiosk runs each paid session (timer, layout, 3-2-1 shots, retakes, filters, stickers, print, QR download). A web dashboard lets the owner manage booths, packages and frames, and see daily sales.

**Live demo: https://kuha-kohl.vercel.app/** — try the [kiosk](https://kuha-kohl.vercel.app/kiosk/demo) (uses your webcam, no sign-up) or "Try the dashboard" on the home page.

| Pick a layout | Review: filters, stickers, retake | Print and QR download |
|---|---|---|
| ![](docs/screenshots/kiosk-layouts.png) | ![](docs/screenshots/kiosk-review.png) | ![](docs/screenshots/kiosk-done.png) |

## Stack

Next.js 16 (App Router, TypeScript) · Supabase (Postgres with row-level security, Auth, Storage) · Vercel (hosting + daily cron) · Vitest · Playwright.

## How the interesting parts work

**The server owns the clock.** A session's end time is computed on the server when staff start it. Every API response carries the server time, and the kiosk corrects for its own clock (`src/lib/kiosk/timer.ts`). Setting the kiosk's clock back doesn't add time. Adding time needs the staff PIN, and 5 wrong PINs lock it for 5 minutes (`src/lib/server/pinLock.ts`).

**Photos survive bad mall Wi-Fi.** Each shot is written to IndexedDB before anything else, then uploaded by a retrying queue (`src/lib/kiosk/uploadQueue.ts`). Uploads are keyed by an id generated on the kiosk, so a retry after a lost response overwrites instead of duplicating. The QR code shows immediately; the gallery fills in as uploads land. Reloading the kiosk mid-session resumes it.

**Print.** Shots are composed on a canvas at 300 dpi (4x6 = 1200x1800 px; strips are 600x1800, printed two per 4x6 sheet and cut). The browser prints only that sheet with `@page { size: 4in 6in }`.

**Privacy.** A consent screen comes before the camera (RA 10173). Galleries live at unguessable 128-bit links, are `noindex`, serve photos through 1-hour signed URLs from a private bucket, and their photos are deleted after 30 days (24 hours for the demo) by `api/cron/cleanup`. Session rows stay as the sales record.

**Tenancy.** Every table has row-level security scoped to the studio (`supabase/migrations`). Kiosks authenticate with a per-booth token (stored only as a bcrypt hash) obtained by a one-time pair code; their writes go through server routes.

## Project map

```
src/lib/kiosk/      timer, layouts + canvas composition, upload queue, session store
src/lib/server/     booth auth, PIN lockout, sessions, gallery, sales, limits
src/app/kiosk/      kiosk UI (/kiosk for paired booths, /kiosk/demo)
src/app/dashboard/  owner dashboard + server actions
src/app/g/[id]/     customer gallery
src/app/api/        kiosk API, demo session, cleanup cron
supabase/           migrations + demo seed
```

## Run locally

1. Create a Supabase project. In the SQL editor run `supabase/migrations/*.sql` in order, then `supabase/seed.sql`.
2. `cp .env.example .env.local` and fill in the keys (Project Settings → API).
3. `npm install && npm run dev`, then open http://localhost:3000.

The seed creates two demo studios: one the public kiosk demo writes to, and one with sample sales that the public demo dashboard reads, so demo visitors never see each other's photos. For the read-only demo dashboard: in Supabase Auth add the user `demo@kuha.app`, run `supabase/seed.sql` again, and set `NEXT_PUBLIC_DEMO_PASSWORD`.

## Tests

```
npm test          # unit tests (timer, layouts, upload queue, auth, gallery, sales, limits)
npm run db:check  # applies migrations + seed to a throwaway local Postgres and checks RLS isolation
npm run e2e       # Playwright with a fake camera: full kiosk session, reload/resume, timer expiry,
                  # wrong PIN, no camera, camera unplugged, unanswered camera prompt, 4x6 print page, demo mode (kiosk API mocked)
```

## Deploy

Push to GitHub, import into Vercel, set the env vars from `.env.example` (plus `CRON_SECRET`), deploy. `vercel.json` schedules the cleanup daily at 03:17 Manila time.

## Not built yet

DSLR tethering (full-resolution remote shutter via a desktop app), in-app payments and subscription billing, a drag-and-drop frame editor.
