import { createServiceClient } from '@/lib/supabase/server';
import { handle, json, HttpError } from '@/lib/server/http';
import { isCronAuthorized, chunk } from '@/lib/server/rules';

/** Daily (vercel.json): deletes expired galleries' photos and sessions, for every studio (demo expires after 24 h). */
export const GET = handle(async (req: Request) => {
  if (!isCronAuthorized(req.headers.get('authorization'), process.env.CRON_SECRET)) throw new HttpError(401, 'Unauthorized');
  const db = createServiceClient();
  const { data: expired, error } = await db.from('sessions').select('id').lt('expires_at', new Date().toISOString()).limit(1000);
  if (error) throw error;
  const ids = (expired ?? []).map((s) => s.id);
  let photos = 0;
  for (const batch of chunk(ids, 100)) {
    const { data: rows } = await db.from('photos').select('path').in('session_id', batch);
    const paths = (rows ?? []).map((r) => r.path);
    // storage first: if it fails, rows remain and the next run retries
    for (const p of chunk(paths, 100)) {
      const { error: rmErr } = await db.storage.from('photos').remove(p);
      if (rmErr) throw rmErr;
    }
    const { error: delErr } = await db.from('sessions').delete().in('id', batch);
    if (delErr) throw delErr;
    photos += paths.length;
  }
  return json({ sessionsDeleted: ids.length, photosDeleted: photos });
});
