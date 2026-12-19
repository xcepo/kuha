import { randomBytes } from 'node:crypto';

const DAY = 86_400_000;

/** 128-bit random, URL-safe: unguessable gallery link. */
export function newGalleryId(): string {
  return randomBytes(16).toString('base64url');
}

export function galleryExpiry(startedAt: Date, isDemo: boolean): Date {
  return new Date(startedAt.getTime() + (isDemo ? DAY : 30 * DAY));
}

type Db = import('@supabase/supabase-js').SupabaseClient;
export type GalleryPhoto = { kind: string; url: string; downloadUrl: string };
export type Gallery =
  | { status: 'ok'; studioName: string; expiresAt: string; photos: GalleryPhoto[] }
  | { status: 'expired' }
  | { status: 'notfound' };

/** Pass a service-role client: galleries are public-by-link, so RLS can't apply. Signed URLs last 1 hour. */
export async function loadGallery(db: Db, galleryId: string, now: Date): Promise<Gallery> {
  if (!/^[A-Za-z0-9_-]{22}$/.test(galleryId)) return { status: 'notfound' };
  const { data: session } = await db
    .from('sessions')
    .select('id, expires_at, studios(name)')
    .eq('gallery_id', galleryId)
    .maybeSingle<{ id: string; expires_at: string; studios: { name: string } | null }>();
  if (!session) return { status: 'notfound' };
  if (Date.parse(session.expires_at) <= now.getTime()) return { status: 'expired' };

  const { data: rows } = await db.from('photos').select('path, kind').eq('session_id', session.id).order('created_at');
  const photos = ((rows ?? []) as { path: string; kind: string }[]).sort((a, b) => Number(b.kind === 'composite') - Number(a.kind === 'composite'));
  const paths = photos.map((p) => p.path);
  const bucket = db.storage.from('photos');
  const [view, download] = paths.length
    ? await Promise.all([bucket.createSignedUrls(paths, 3600), bucket.createSignedUrls(paths, 3600, { download: true })])
    : [{ data: [] }, { data: [] }];
  const url = (list: { path: string | null; signedUrl: string | null }[] | null, path: string) => list?.find((x) => x.path === path)?.signedUrl ?? '';
  return {
    status: 'ok',
    studioName: session.studios?.name ?? 'Kuha',
    expiresAt: session.expires_at,
    photos: photos.map((p) => ({ kind: p.kind, url: url(view.data, p.path), downloadUrl: url(download.data, p.path) })),
  };
}
