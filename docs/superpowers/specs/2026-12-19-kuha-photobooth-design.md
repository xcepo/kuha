# Kuha: self-photo studio system (design)

Working name "Kuha" (Tagalog: "take a photo"). Rename anytime.

## Intent

Software that runs a mall self-photo studio session: a kiosk screen inside the studio plus a web dashboard for the owner. Studios pay a monthly fee per booth (SaaS).
**Why:** a portfolio project first, so it must be live, clickable without signup, and show real engineering. Selling to studios comes later.

## Goals
- A customer can run a whole session alone: timer, layout pick, countdown shots, retake, print, QR download.
- An owner can manage frames, packages, booths and see sessions/sales.
- A recruiter can try the kiosk from the portfolio link using their laptop webcam.

## Non-goals (v1)
- Booking/reservations, DSLR tethering (full-res remote shutter), in-app payment processing, subscription billing (pricing page only), native mobile apps, AI filters, multi-language UI.

## Anti-goals (failure even if it "works")
- Losing a customer's photos (e.g. mall Wi-Fi drops mid-upload).
- Customer photos discoverable by strangers.
- Customer can extend or bypass the paid timer from the kiosk.

## Constraints
- Runs in a browser on a studio PC/laptop/tablet; camera = webcam or real camera via HDMI capture card (appears as a webcam).
- Mall Wi-Fi is unreliable: capture and print must work offline.
- PH Data Privacy Act (RA 10173): consent notice before capture, defined retention.
- Free tiers: Vercel + Supabase.

## Approaches
| | Approach | Trade-off |
|---|---|---|
| **Picked** | Browser app (Next.js) using `getUserMedia`; any webcam or capture-card camera | Demoable from a link, one codebase; preview-frame quality, not full DSLR resolution |
| | Desktop app (Electron + gphoto2) with full DSLR control | Best quality; can't demo online, much more work |
| | Native tablet app | Good kiosk feel; app-store friction, tablet camera quality |

Picked by the user ("go with your pick"): browser app, upgrade path to Electron later.

## Stack (my call, user accepted)
Next.js + TypeScript, Supabase (Postgres, Auth, Storage), Vercel.

## How it works

### Kiosk (`/kiosk/[boothId]`, fullscreen)
1. **Pairing:** owner opens kiosk URL on the studio device and pairs it once with a booth code; device stores a booth token.
2. **Idle screen** → staff starts a session with a PIN and picks the package (customer pays at the counter, cash/GCash; v1 doesn't process payment).
3. **Session timer** from the package (e.g. 15 min); visible always, warning at 5 min and 1 min; ends the session at 0. Only staff PIN can extend.
4. Customer sees privacy consent → picks a layout/frame → live preview → 3-2-1 countdown per shot → review, retake (limit per package) → stickers/filters (simple CSS/canvas filters).
5. **Compose** shots onto the frame PNG on a canvas at print resolution (300 dpi).
6. **Print** via browser print dialog with `@page` sized for 4x6 (2x6 strips printed 2-up and cut).
7. **QR code** → gallery `/g/[id]` (unguessable random id, not indexed, expires after 30 days; demo: 24 h).
8. **Offline-safe:** photos saved to IndexedDB first; upload queue retries until confirmed; QR shows immediately and the gallery fills in when uploads land.

### Owner dashboard (`/dashboard`, Supabase Auth)
- Studio → booths (pair/unpair, kiosk status last seen).
- Frames: upload PNG + choose a slot preset (strip-4, grid-2x2, single); custom slot editor later.
- Packages: name, minutes, price, retake limit, prints.
- Sessions: list per day with package, price, photo count; daily sales total.

### Data (Postgres, row-level security per studio)
`studios, members, booths, frames, packages, sessions, photos`.

### Demo mode
Public "Demo Studio": "Try the kiosk" (laptop webcam, no PIN) and "Try the dashboard" (read-only demo owner). Demo data resets daily.

### Tests
- Unit: frame slot math/composition, timer (can't go past end, extend needs PIN), upload queue retry.
- E2E (Playwright, Chromium fake camera): full kiosk session → QR → gallery shows photos.

## Left to the builder
File/folder layout, UI styling, exact filter set, sticker assets, schema column details.

## Calls I made (check these)
- Staff PIN starts sessions; payment taken at the counter, not in-app.
- 30-day gallery retention (24 h for demo).
- Slot presets instead of a drag-and-drop frame editor in v1.
- Print through the browser print dialog (needs a hands-on test with a real photo printer).
