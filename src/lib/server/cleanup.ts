import type { SupabaseClient } from '@supabase/supabase-js';
import { chunk } from './rules';

const PAGE = 1000;

/**
 * Deletes the photos (storage files and rows) of expired galleries. Session rows stay, marked purged,
 * because they are the studio's sales history. Loops until no unpurged expired session is left.
 */
export async function cleanupExpired(db: SupabaseClient, now: Date): Promise<{ sessionsPurged: number; photosDeleted: number }> {
  let sessionsPurged = 0;
  let photosDeleted = 0;
  for (;;) {
    const { data: expired, error } = await db.from('sessions').select('id').lt('expires_at', now.toISOString()).is('purged_at', null).limit(PAGE);
    if (error) throw error;
    const ids = (expired ?? []).map((s: { id: string }) => s.id);
    if (!ids.length) break;
    for (const batch of chunk(ids, 100)) {
      const { data: rows } = await db.from('photos').select('path').in('session_id', batch);
      const paths = (rows ?? []).map((r: { path: string }) => r.path);
      // storage first: if it fails, rows remain and the next run retries
      for (const p of chunk(paths, 100)) {
        const { error: rmErr } = await db.storage.from('photos').remove(p);
        if (rmErr) throw rmErr;
      }
      const { error: delErr } = await db.from('photos').delete().in('session_id', batch);
      if (delErr) throw delErr;
      const { error: upErr } = await db.from('sessions').update({ purged_at: now.toISOString() }).in('id', batch);
      if (upErr) throw upErr;
      photosDeleted += paths.length;
      sessionsPurged += batch.length;
    }
  }
  return { sessionsPurged, photosDeleted };
}
