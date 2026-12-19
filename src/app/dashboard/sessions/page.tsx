import Link from 'next/link';
import { getStudio } from '@/lib/dashboard/studio';
import { dailySales, manilaDate, manilaDayRange } from '@/lib/server/sales';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, isDemo } = await getStudio();
  const today = manilaDate(new Date());
  const q = (await searchParams).date;
  const date = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : today;
  const since = manilaDayRange(manilaDate(new Date(Date.parse(`${today}T00:00:00+08:00`) - 29 * 86_400_000))).from;
  const { from, to } = manilaDayRange(date);

  const [{ data: recent }, { data: day }] = await Promise.all([
    db.from('sessions').select('started_at, price_php').gte('started_at', since),
    db
      .from('sessions')
      .select('id, started_at, price_php, gallery_id, packages(name), booths(name), photos(count)')
      .gte('started_at', from)
      .lt('started_at', to)
      .order('started_at', { ascending: false }),
  ]);
  const days = dailySales(recent ?? []);
  const total30 = days.reduce((s, d) => s + d.totalPhp, 0);
  type Row = { id: string; started_at: string; price_php: number; gallery_id: string; packages: { name: string } | null; booths: { name: string } | null; photos: { count: number }[] };
  const rows = (day ?? []) as unknown as Row[];

  return (
    <>
      <h1 className="text-3xl font-black">Sessions & sales</h1>
      <p className="mt-1 text-neutral-500">Last 30 days: <b className="text-neutral-900 dark:text-white">{peso(total30)}</b> from {days.reduce((s, d) => s + d.count, 0)} sessions</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {days.map((d) => (
          <Link key={d.date} href={`?date=${d.date}`} className={`shrink-0 rounded-xl border px-4 py-2 text-sm ${d.date === date ? 'border-rose-500' : 'border-neutral-200 dark:border-neutral-800'}`}>
            <div className="font-semibold">{d.date}</div>
            <div className="text-neutral-500">{d.count} · {peso(d.totalPhp)}</div>
          </Link>
        ))}
      </div>

      <form className="mt-6 flex items-end gap-2">
        <label className="text-sm font-medium">Day<input type="date" name="date" defaultValue={date} className="mt-1 block rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700" /></label>
        <button className="rounded-lg border border-neutral-300 px-4 py-2 dark:border-neutral-700">Show</button>
      </form>

      <h2 className="mt-8 text-lg font-bold">{date}: {rows.length} sessions · {peso(rows.reduce((s, r) => s + r.price_php, 0))}</h2>
      <table className="mt-3 w-full max-w-4xl text-left text-sm">
        <thead className="text-neutral-500"><tr><th className="py-2">Time</th><th>Booth</th><th>Package</th><th>Price</th><th>Photos</th><th /></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-neutral-200 dark:border-neutral-800">
              <td className="py-2">{new Date(r.started_at).toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' })}</td>
              <td>{r.booths?.name}</td>
              <td>{r.packages?.name ?? '—'}</td>
              <td>{peso(r.price_php)}</td>
              <td>{r.photos[0]?.count ?? 0}</td>
              <td>{!isDemo && <a href={`/g/${r.gallery_id}`} target="_blank" className="text-rose-600 underline">Gallery</a>}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6} className="py-6 text-neutral-500">No sessions this day.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
