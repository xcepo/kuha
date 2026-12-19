import { createServiceClient } from '@/lib/supabase/server';
import { requireBooth } from '@/lib/server/boothAuth';
import { handle, json } from '@/lib/server/http';

/** What the kiosk needs on its idle screen: booth name, packages, frames (signed image URLs). */
export const GET = handle(async (req: Request) => {
  const booth = await requireBooth(req);
  const db = createServiceClient();
  const [{ data: b }, { data: packages }, { data: frames }] = await Promise.all([
    db.from('booths').select('name, studios(name, is_demo)').eq('id', booth.boothId).single(),
    db.from('packages').select('id, name, minutes, price_php, retake_limit, prints').eq('studio_id', booth.studioId).order('price_php'),
    db.from('frames').select('id, name, preset, image_path').eq('studio_id', booth.studioId).order('name'),
  ]);
  const signed = await Promise.all(
    (frames ?? []).map(async (f) => {
      // paths starting with "/" are bundled assets (demo frames in public/), not storage objects
      if (f.image_path.startsWith('/')) return { id: f.id, name: f.name, preset: f.preset, url: f.image_path };
      const { data } = await db.storage.from('frames').createSignedUrl(f.image_path, 86_400);
      return { id: f.id, name: f.name, preset: f.preset, url: data?.signedUrl ?? null };
    }),
  );
  return json({ booth: b, packages: packages ?? [], frames: signed });
});
