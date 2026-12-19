import Link from 'next/link';
import { getStudio } from '@/lib/dashboard/studio';

export default async function Overview() {
  const { db, studioName } = await getStudio();
  const [booths, packages, frames] = await Promise.all([
    db.from('booths').select('id', { count: 'exact', head: true }),
    db.from('packages').select('id', { count: 'exact', head: true }),
    db.from('frames').select('id', { count: 'exact', head: true }),
  ]);
  const cards = [
    ['Booths', booths.count ?? 0, '/dashboard/booths'],
    ['Packages', packages.count ?? 0, '/dashboard/packages'],
    ['Frames', frames.count ?? 0, '/dashboard/frames'],
  ] as const;
  return (
    <>
      <h1 className="text-3xl font-black">{studioName}</h1>
      <div className="mt-8 grid max-w-2xl grid-cols-3 gap-4">
        {cards.map(([label, n, href]) => (
          <Link key={label} href={href} className="rounded-2xl border border-neutral-200 p-5 hover:border-rose-400 dark:border-neutral-800">
            <div className="text-3xl font-black">{n}</div>
            <div className="text-sm text-neutral-500">{label}</div>
          </Link>
        ))}
      </div>
      <ol className="mt-10 max-w-2xl list-decimal space-y-2 pl-5 text-neutral-600 dark:text-neutral-400">
        <li>Add a package (time and price) on the Packages page.</li>
        <li>Create a booth with a staff PIN; you get a pair code.</li>
        <li>Open <code>/kiosk</code> on the studio computer and enter the pair code.</li>
        <li>Optional: upload your studio&apos;s frame designs.</li>
      </ol>
    </>
  );
}
