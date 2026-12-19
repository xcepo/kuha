import 'server-only';
import bcrypt from 'bcryptjs';
import { createServiceClient } from '@/lib/supabase/server';
import { HttpError } from './http';
import { isPinLocked, afterPinAttempt } from './pinLock';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const hashSecret = (s: string) => bcrypt.hash(s, 10);

export async function verifySecret(s: string, hash: string | null | undefined): Promise<boolean> {
  return !!hash && bcrypt.compare(s, hash);
}

export function parseBoothAuth(req: Request): { boothId: string; token: string } | null {
  const m = /^Bearer ([^.\s]+)\.(\S+)$/.exec(req.headers.get('authorization') ?? '');
  if (!m || !UUID.test(m[1])) return null;
  return { boothId: m[1], token: m[2] };
}

/** Authenticates a paired kiosk. Throws 401. */
export async function requireBooth(req: Request): Promise<{ boothId: string; studioId: string }> {
  const auth = parseBoothAuth(req);
  if (!auth) throw new HttpError(401, 'Kiosk not paired');
  const db = createServiceClient();
  const { data: booth } = await db.from('booths').select('id, studio_id, token_hash').eq('id', auth.boothId).maybeSingle();
  if (!booth || !(await verifySecret(auth.token, booth.token_hash))) throw new HttpError(401, 'Kiosk not paired');
  await db.from('booths').update({ last_seen_at: new Date().toISOString() }).eq('id', booth.id);
  return { boothId: booth.id, studioId: booth.studio_id };
}

/** Verifies the booth's staff PIN with lockout after repeated failures. Throws 403/429. */
export async function checkStaffPin(boothId: string, pin: unknown): Promise<void> {
  const db = createServiceClient();
  const { data: booth } = await db
    .from('booths')
    .select('staff_pin_hash, pin_failures, pin_locked_until')
    .eq('id', boothId)
    .single();
  const now = new Date();
  if (!booth || isPinLocked(booth.pin_locked_until, now)) throw new HttpError(429, 'Too many wrong PINs. Try again in 5 minutes.');
  const ok = typeof pin === 'string' && (await verifySecret(pin, booth.staff_pin_hash));
  await db.from('booths').update(afterPinAttempt(ok, booth.pin_failures, now)).eq('id', boothId);
  if (!ok) throw new HttpError(403, 'Wrong PIN');
}
