import { timingSafeEqual } from 'node:crypto';

export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

const UPLOAD_GRACE_MS = 60 * 60_000; // slow Wi-Fi: queued photos may arrive after the session ends
const MAX_PHOTOS = 30;

/** Limits what a booth token (including the public demo token) can store. */
export function uploadRejection(endsAt: string, nowMs: number, existingPhotos: number): string | null {
  if (nowMs > Date.parse(endsAt) + UPLOAD_GRACE_MS) return 'Session closed';
  if (existingPhotos >= MAX_PHOTOS) return 'Photo limit reached';
  return null;
}

export function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

export const DEMO_WINDOW_MS = 10 * 60_000;
// shortcut: one global cap instead of per-IP (no shared memory on serverless); add per-IP limits if the demo gets abused
export const demoRateLimited = (sessionsInWindow: number) => sessionsInWindow >= 30;
