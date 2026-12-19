import { computeOffset } from './timer';
import type { BoothCredentials } from './sessionStore';
import type { QueuedPhoto } from './uploadQueue';

export class KioskApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let offsetMs = 0;
/** Server clock minus device clock, refreshed on every API response. */
export const clockOffset = () => offsetMs;

export async function kioskFetch<T>(path: string, booth: BoothCredentials | null, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const start = Date.now();
  const res = await fetch(path, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: {
      ...(booth ? { authorization: `Bearer ${booth.boothId}.${booth.token}` } : {}),
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (typeof data.serverNow === 'number') offsetMs = computeOffset(data.serverNow, start, Date.now());
  if (!res.ok) throw new KioskApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export function uploader(booth: BoothCredentials) {
  return async (p: QueuedPhoto) => {
    const form = new FormData();
    form.set('id', p.id);
    form.set('sessionId', p.sessionId);
    form.set('kind', p.kind);
    form.set('file', p.blob, `${p.id}.jpg`);
    const res = await fetch('/api/kiosk/upload', {
      method: 'POST',
      headers: { authorization: `Bearer ${booth.boothId}.${booth.token}` },
      body: form,
    });
    if (!res.ok) throw new KioskApiError(res.status, 'upload failed');
  };
}

export type KioskPackage = { id: string; name: string; minutes: number; price_php: number; retake_limit: number; prints: number };
export type KioskFrame = { id: string; name: string; preset: 'strip4' | 'grid2x2' | 'single'; url: string | null };
export type KioskConfig = { booth: { name: string; studios: { name: string; is_demo: boolean } | null }; packages: KioskPackage[]; frames: KioskFrame[] };
export type StartedSession = { sessionId: string; galleryId: string; endsAt: string; retakeLimit: number; prints: number; packageName: string };
