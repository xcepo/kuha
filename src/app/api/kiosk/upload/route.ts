import { createServiceClient } from '@/lib/supabase/server';
import { requireBooth } from '@/lib/server/boothAuth';
import { handle, json, HttpError } from '@/lib/server/http';
import { uploadRejection } from '@/lib/server/rules';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Idempotent: keyed by the kiosk-generated photo id, so a retry after a lost response overwrites, never duplicates. */
export const POST = handle(async (req: Request) => {
  const booth = await requireBooth(req);
  const form = await req.formData().catch(() => {
    throw new HttpError(400, 'Expected multipart form');
  });
  const id = String(form.get('id') ?? '');
  const sessionId = String(form.get('sessionId') ?? '');
  const kind = String(form.get('kind') ?? '');
  const file = form.get('file');
  if (!UUID.test(id) || !UUID.test(sessionId)) throw new HttpError(400, 'Invalid id');
  if (kind !== 'shot' && kind !== 'composite') throw new HttpError(400, 'Invalid kind');
  if (!(file instanceof Blob) || file.type !== 'image/jpeg') throw new HttpError(400, 'Expected a JPEG');

  const db = createServiceClient();
  const { data: session } = await db
    .from('sessions')
    .select('id, ends_at, studios(is_demo)')
    .eq('id', sessionId)
    .eq('booth_id', booth.boothId)
    .maybeSingle<{ id: string; ends_at: string; studios: { is_demo: boolean } | null }>();
  if (!session) throw new HttpError(404, 'Session not found');
  const { count } = await db.from('photos').select('id', { count: 'exact', head: true }).eq('session_id', sessionId).neq('id', id);
  const rejection = uploadRejection({ endsAt: session.ends_at, nowMs: Date.now(), existingPhotos: count ?? 0, bytes: file.size, isDemo: !!session.studios?.is_demo });
  if (rejection) throw new HttpError(rejection === 'Photo too large' ? 413 : 409, rejection);

  const { data: existing } = await db.from('photos').select('session_id').eq('id', id).maybeSingle();
  if (existing && existing.session_id !== sessionId) throw new HttpError(409, 'Photo id already used');
  const path = `${booth.studioId}/${sessionId}/${id}.jpg`;
  const { error: upErr } = await db.storage.from('photos').upload(path, file, { contentType: 'image/jpeg', upsert: true });
  if (upErr) throw upErr;
  const { error } = await db.from('photos').upsert({ id, session_id: sessionId, kind, path });
  if (error?.code === '42501') throw new HttpError(409, 'Photo id already used');
  if (error) throw error;
  return json({ ok: true });
});
