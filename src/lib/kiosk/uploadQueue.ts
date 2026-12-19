import { set, del, entries } from 'idb-keyval';

export type QueuedPhoto = { id: string; sessionId: string; kind: 'shot' | 'composite'; blob: Blob };

const PREFIX = 'photo:';

/** Saved to IndexedDB before any upload, so a Wi-Fi drop or reload can't lose the photo. */
export async function enqueue(p: QueuedPhoto): Promise<void> {
  await set(PREFIX + p.id, p);
}

export async function pending(sessionId?: string): Promise<QueuedPhoto[]> {
  const all = (await entries<string, QueuedPhoto>())
    .filter(([k]) => typeof k === 'string' && k.startsWith(PREFIX))
    .map(([, v]) => v);
  return sessionId ? all.filter((p) => p.sessionId === sessionId) : all;
}

type FlushResult = { uploaded: number; failed: number; dropped: number };
let flushing: Promise<FlushResult> | null = null;

// The server will never accept these (bad request, session gone, closed or full, too large): stop retrying.
// 401 is kept: the booth may be re-paired and the photo is still the customer's.
const PERMANENT = new Set([400, 404, 409, 413]);
const isPermanent = (e: unknown) => typeof (e as { status?: unknown })?.status === 'number' && PERMANENT.has((e as { status: number }).status);

/** Uploads each queued photo; removes it only after upload resolves. Concurrent calls share one run. */
export function flush(upload: (p: QueuedPhoto) => Promise<void>): Promise<FlushResult> {
  flushing ??= (async () => {
    let uploaded = 0;
    let failed = 0;
    let dropped = 0;
    for (const p of await pending()) {
      try {
        await upload(p);
        await del(PREFIX + p.id);
        uploaded++;
      } catch (e) {
        if (isPermanent(e)) {
          await del(PREFIX + p.id);
          dropped++;
        } else failed++;
      }
    }
    return { uploaded, failed, dropped };
  })().finally(() => (flushing = null));
  return flushing;
}

export function startAutoFlush(upload: (p: QueuedPhoto) => Promise<void>, intervalMs = 10_000): () => void {
  const run = () => void flush(upload);
  const timer = setInterval(run, intervalMs);
  window.addEventListener('online', run);
  run();
  return () => {
    clearInterval(timer);
    window.removeEventListener('online', run);
  };
}
