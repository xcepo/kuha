import { randomBytes } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/server';
import { hashSecret } from '@/lib/server/boothAuth';
import { handle, json, readJson, HttpError } from '@/lib/server/http';

/** One-time pairing: exchanges the dashboard's pair code for a long-lived booth token. */
export const POST = handle(async (req: Request) => {
  const { pairCode } = await readJson(req);
  if (typeof pairCode !== 'string' || !pairCode.trim()) throw new HttpError(400, 'pairCode required');
  const db = createServiceClient();
  const { data: booth } = await db.from('booths').select('id').eq('pair_code', pairCode.trim().toUpperCase()).maybeSingle();
  if (!booth) throw new HttpError(404, 'Pair code not found');
  const token = randomBytes(32).toString('base64url');
  await db.from('booths').update({ token_hash: await hashSecret(token), pair_code: null }).eq('id', booth.id);
  return json({ boothId: booth.id, token });
});
