import { createServiceClient } from '@/lib/supabase/server';
import { startSession } from '@/lib/server/kioskSession';
import { handle, json, HttpError } from '@/lib/server/http';
import { DEMO_WINDOW_MS, demoRateLimited } from '@/lib/server/rules';
import { DEMO_BOOTH, DEMO_STUDIO_ID, DEMO_PACKAGE_ID } from '@/lib/demo';

/** Starts a demo session without pairing or PIN. Only ever touches the demo studio. */
export const POST = handle(async () => {
  const db = createServiceClient();
  const { count } = await db
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('studio_id', DEMO_STUDIO_ID)
    .gte('started_at', new Date(Date.now() - DEMO_WINDOW_MS).toISOString());
  if (demoRateLimited(count ?? 0)) throw new HttpError(429, 'The demo is busy right now. Try again in a few minutes.');
  const session = await startSession({ boothId: DEMO_BOOTH.boothId, studioId: DEMO_STUDIO_ID }, DEMO_PACKAGE_ID);
  return json({ booth: DEMO_BOOTH, session });
});
