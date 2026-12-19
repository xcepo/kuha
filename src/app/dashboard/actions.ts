'use server';
import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { requireOwner } from '@/lib/dashboard/studio';
import { validatePin, validatePackage, newPairCode, validateFrameFile, pngSize, type PackageInput } from '@/lib/dashboard/validate';
import { hashSecret } from '@/lib/server/boothAuth';
import { LAYOUTS, type Preset } from '@/lib/kiosk/layouts';

export type ActionResult = { error?: string; ok?: string };

async function run(fn: () => Promise<ActionResult>, path: string): Promise<ActionResult> {
  try {
    const r = await fn();
    revalidatePath(path);
    return r;
  } catch (e) {
    unstable_rethrow(e); // e.g. redirect('/login') from getStudio
    return { error: e instanceof Error ? e.message : 'Something went wrong' };
  }
}

export async function createBooth(_: ActionResult, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const name = String(form.get('name') ?? '').trim();
    const pin = String(form.get('pin') ?? '');
    if (!name) return { error: 'Booth name is required' };
    const pinError = validatePin(pin);
    if (pinError) return { error: pinError };
    const { db, studioId } = await requireOwner();
    const pairCode = newPairCode();
    const { error } = await db.from('booths').insert({ studio_id: studioId, name, staff_pin_hash: await hashSecret(pin), pair_code: pairCode });
    if (error) throw error;
    return { ok: `Booth created. Pair code: ${pairCode}` };
  }, '/dashboard/booths');
}

/** New pair code and the old device is signed out (its token is cleared). */
export async function resetPairCode(boothId: string): Promise<ActionResult> {
  return run(async () => {
    const { db } = await requireOwner();
    const pairCode = newPairCode();
    const { error } = await db.from('booths').update({ pair_code: pairCode, token_hash: null }).eq('id', boothId);
    if (error) throw error;
    return { ok: `New pair code: ${pairCode}` };
  }, '/dashboard/booths');
}

export async function uploadFrame(_: ActionResult, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const name = String(form.get('name') ?? '').trim();
    const preset = String(form.get('preset')) as Preset;
    const file = form.get('file');
    if (!name) return { error: 'Frame name is required' };
    if (!(preset in LAYOUTS)) return { error: 'Pick a layout' };
    if (!(file instanceof File)) return { error: 'Choose a PNG file' };
    const fileError = validateFrameFile(file);
    if (fileError) return { error: fileError };
    const { db, studioId } = await requireOwner();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const size = pngSize(bytes);
    if (!size) return { error: 'That file is not a valid PNG' };
    const path = `${studioId}/${crypto.randomUUID()}.png`;
    const { error: upErr } = await db.storage.from('frames').upload(path, bytes, { contentType: 'image/png' });
    if (upErr) throw upErr;
    const { error } = await db.from('frames').insert({ studio_id: studioId, name, preset, image_path: path });
    if (error) throw error;
    const l = LAYOUTS[preset];
    const mismatch = Math.abs(size.width / size.height - l.width / l.height) > 0.01;
    return { ok: mismatch ? `Frame saved, but it is ${size.width}x${size.height}; this layout expects ${l.width}x${l.height}, so it will be stretched.` : 'Frame saved.' };
  }, '/dashboard/frames');
}

export async function deleteFrame(frameId: string): Promise<ActionResult> {
  return run(async () => {
    const { db } = await requireOwner();
    const { data } = await db.from('frames').delete().eq('id', frameId).select('image_path').maybeSingle();
    if (data) await db.storage.from('frames').remove([data.image_path]);
    return { ok: 'Frame deleted.' };
  }, '/dashboard/frames');
}

export async function upsertPackage(_: ActionResult, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const p: PackageInput = {
      id: form.get('id') ? String(form.get('id')) : undefined,
      name: String(form.get('name') ?? '').trim(),
      minutes: Number(form.get('minutes')),
      pricePhp: Number(form.get('pricePhp')),
      retakeLimit: Number(form.get('retakeLimit')),
      prints: Number(form.get('prints')),
    };
    const err = validatePackage(p);
    if (err) return { error: err };
    const { db, studioId } = await requireOwner();
    const row = { studio_id: studioId, name: p.name, minutes: p.minutes, price_php: p.pricePhp, retake_limit: p.retakeLimit, prints: p.prints };
    const { error } = p.id ? await db.from('packages').update(row).eq('id', p.id) : await db.from('packages').insert(row);
    if (error) throw error;
    return { ok: 'Package saved.' };
  }, '/dashboard/packages');
}

export async function deletePackage(packageId: string): Promise<ActionResult> {
  return run(async () => {
    const { db } = await requireOwner();
    const { error } = await db.from('packages').delete().eq('id', packageId);
    if (error) throw error;
    return { ok: 'Package deleted.' };
  }, '/dashboard/packages');
}
