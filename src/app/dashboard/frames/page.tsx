import { getStudio } from '@/lib/dashboard/studio';
import { LAYOUTS, type Preset } from '@/lib/kiosk/layouts';
import { uploadFrame, deleteFrame } from '../actions';
import { ActionForm, ActionButton, Input } from '../_ui';

export default async function FramesPage() {
  const { db } = await getStudio();
  const { data: frames } = await db.from('frames').select('id, name, preset, image_path').order('name');
  const signed = await Promise.all(
    (frames ?? []).map(async (f) => ({
      ...f,
      url: f.image_path.startsWith('/') ? f.image_path : (await db.storage.from('frames').createSignedUrl(f.image_path, 3600)).data?.signedUrl,
    })),
  );
  return (
    <>
      <h1 className="text-3xl font-black">Frames</h1>
      <p className="mt-1 max-w-2xl text-neutral-500">
        Upload a PNG the size of the layout with transparent windows where the photos go: strip {LAYOUTS.strip4.width}x{LAYOUTS.strip4.height}, 2x2 and single {LAYOUTS.single.width}x{LAYOUTS.single.height}.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {signed.map((f) => (
          <figure key={f.id} className="rounded-2xl border border-neutral-200 p-3 dark:border-neutral-800">
            {f.url && <img src={f.url} alt="" className="mx-auto h-48 bg-[repeating-conic-gradient(#ddd_0_25%,#fff_0_50%)] bg-[length:16px_16px]" />}
            <figcaption className="mt-2 text-sm"><b>{f.name}</b><br /><span className="text-neutral-500">{LAYOUTS[f.preset as Preset].label}</span></figcaption>
            <div className="mt-2"><ActionButton action={deleteFrame.bind(null, f.id)} label="Delete" confirm={`Delete ${f.name}?`} /></div>
          </figure>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-bold">Upload a frame</h2>
      <ActionForm action={uploadFrame} submit="Upload" className="mt-3">
        <Input label="Name" name="name" required />
        <label className="text-sm font-medium">
          Layout
          <select name="preset" className="mt-1 block rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700">
            {(Object.keys(LAYOUTS) as Preset[]).map((p) => <option key={p} value={p}>{LAYOUTS[p].label}</option>)}
          </select>
        </label>
        <Input label="PNG file" name="file" type="file" accept="image/png" required />
      </ActionForm>
    </>
  );
}
