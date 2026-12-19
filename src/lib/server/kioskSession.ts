import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { HttpError } from './http';
import { newGalleryId, galleryExpiry } from './gallery';

export type KioskSession = {
  sessionId: string;
  galleryId: string;
  endsAt: string;
  retakeLimit: number;
  prints: number;
  packageName: string;
};

const COLS = 'id, gallery_id, ends_at, packages(name, retake_limit, prints)';

type Row = { id: string; gallery_id: string; ends_at: string; packages: { name: string; retake_limit: number; prints: number } | null };

function toKiosk(r: Row): KioskSession {
  return {
    sessionId: r.id,
    galleryId: r.gallery_id,
    endsAt: new Date(r.ends_at).toISOString(),
    retakeLimit: r.packages?.retake_limit ?? 0,
    prints: r.packages?.prints ?? 1,
    packageName: r.packages?.name ?? '',
  };
}

/** End time is computed here, on the server: the kiosk cannot choose its own time. */
export async function startSession(booth: { boothId: string; studioId: string }, packageId: unknown): Promise<KioskSession> {
  if (typeof packageId !== 'string') throw new HttpError(400, 'packageId required');
  const db = createServiceClient();
  const [{ data: pkg }, { data: studio }] = await Promise.all([
    db.from('packages').select('id, minutes, price_php').eq('id', packageId).eq('studio_id', booth.studioId).maybeSingle(),
    db.from('studios').select('is_demo').eq('id', booth.studioId).single(),
  ]);
  if (!pkg) throw new HttpError(404, 'Package not found');
  const now = new Date();
  const { data, error } = await db
    .from('sessions')
    .insert({
      studio_id: booth.studioId,
      booth_id: booth.boothId,
      package_id: pkg.id,
      gallery_id: newGalleryId(),
      started_at: now.toISOString(),
      ends_at: new Date(now.getTime() + pkg.minutes * 60_000).toISOString(),
      price_php: pkg.price_php,
      expires_at: galleryExpiry(now, !!studio?.is_demo).toISOString(),
    })
    .select(COLS)
    .single();
  if (error) throw error;
  return toKiosk(data as unknown as Row);
}

export async function getBoothSession(boothId: string, sessionId: string): Promise<KioskSession> {
  const { data } = await createServiceClient().from('sessions').select(COLS).eq('id', sessionId).eq('booth_id', boothId).maybeSingle();
  if (!data) throw new HttpError(404, 'Session not found');
  return toKiosk(data as unknown as Row);
}

export async function extendSession(boothId: string, sessionId: string, minutes: unknown): Promise<KioskSession> {
  if (!Number.isInteger(minutes) || (minutes as number) < 1 || (minutes as number) > 60) throw new HttpError(400, 'minutes must be 1-60');
  const current = await getBoothSession(boothId, sessionId);
  const from = Math.max(Date.parse(current.endsAt), Date.now());
  const endsAt = new Date(from + (minutes as number) * 60_000).toISOString();
  await createServiceClient().from('sessions').update({ ends_at: endsAt }).eq('id', sessionId).eq('booth_id', boothId);
  return { ...current, endsAt };
}
