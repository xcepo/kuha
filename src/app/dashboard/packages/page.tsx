import { getStudio } from '@/lib/dashboard/studio';
import { upsertPackage, deletePackage } from '../actions';
import { ActionForm, ActionButton, Input } from '../_ui';

type Pkg = { id?: string; name: string; minutes: number; price_php: number; retake_limit: number; prints: number };

function Fields({ p }: { p?: Pkg }) {
  return (
    <>
      {p?.id && <input type="hidden" name="id" value={p.id} />}
      <Input label="Name" name="name" defaultValue={p?.name} placeholder="Barkada 30 min" required />
      <Input label="Minutes" name="minutes" type="number" min={1} max={120} defaultValue={p?.minutes ?? 15} required className="w-24" />
      <Input label="Price (₱)" name="pricePhp" type="number" min={0} defaultValue={p?.price_php ?? 299} required />
      <Input label="Retakes" name="retakeLimit" type="number" min={0} defaultValue={p?.retake_limit ?? 2} required />
      <Input label="Prints" name="prints" type="number" min={0} defaultValue={p?.prints ?? 1} required />
    </>
  );
}

export default async function PackagesPage() {
  const { db } = await getStudio();
  const { data } = await db.from('packages').select('id, name, minutes, price_php, retake_limit, prints').order('price_php');
  return (
    <>
      <h1 className="text-3xl font-black">Packages</h1>
      <p className="mt-1 text-neutral-500">Staff pick one of these when starting a session at the kiosk.</p>
      <div className="mt-6 space-y-4">
        {data?.map((p) => (
          <div key={p.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <ActionForm action={upsertPackage} submit="Save"><Fields p={p} /></ActionForm>
            <div className="mt-2"><ActionButton action={deletePackage.bind(null, p.id)} label="Delete" confirm={`Delete ${p.name}?`} /></div>
          </div>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-bold">Add a package</h2>
      <ActionForm action={upsertPackage} submit="Add package" className="mt-3"><Fields /></ActionForm>
    </>
  );
}
