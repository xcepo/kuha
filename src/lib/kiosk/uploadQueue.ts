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

let flushing: Promise<{ uploaded: number; failed: number }> | null = null;

/** Uploads each queued photo; removes it only after upload resolves. Concurrent calls share one run. */
export function flush(upload: (p: QueuedPhoto) => Promise<void>): Promise<{ uploaded: number; failed: number }> {
  flushing ??= (async () => {
    let uploaded = 0;
    let failed = 0;
    for (const p of await pending()) {
      try {
        await upload(p);
        await del(PREFIX + p.id);
        uploaded++;
      } catch {
        failed++;
      }
    }
    return { uploaded, failed };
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
