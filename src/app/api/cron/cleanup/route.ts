import { createServiceClient } from '@/lib/supabase/server';
import { handle, json, HttpError } from '@/lib/server/http';
import { isCronAuthorized } from '@/lib/server/rules';
import { cleanupExpired } from '@/lib/server/cleanup';

/** Daily (vercel.json): deletes expired galleries' photos for every studio (demo expires after 24 h); keeps sales rows. */
export const GET = handle(async (req: Request) => {
  if (!isCronAuthorized(req.headers.get('authorization'), process.env.CRON_SECRET)) throw new HttpError(401, 'Unauthorized');
  const db = createServiceClient();
  const result = await cleanupExpired(db, new Date());
  const { error } = await db.rpc('refresh_demo_sales');
  if (error) throw error;
  return json(result);
});
