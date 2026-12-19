import { getStudio } from '@/lib/dashboard/studio';
import { createBooth, resetPairCode } from '../actions';
import { ActionForm, ActionButton, Input } from '../_ui';

const ONLINE_MS = 2 * 60_000;

export default async function BoothsPage() {
  const { db } = await getStudio();
  const { data: booths } = await db.from('booths').select('id, name, pair_code, token_hash, last_seen_at').order('name');
  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request (cookies make it dynamic)
  const now = Date.now();
  return (
    <>
      <h1 className="text-3xl font-black">Booths</h1>
      <table className="mt-6 w-full max-w-3xl text-left text-sm">
        <thead className="text-neutral-500"><tr><th className="py-2">Name</th><th>Status</th><th>Pair code</th><th /></tr></thead>
        <tbody>
          {booths?.map((b) => {
            const online = b.last_seen_at && now - Date.parse(b.last_seen_at) < ONLINE_MS;
            return (
              <tr key={b.id} className="border-t border-neutral-200 dark:border-neutral-800">
                <td className="py-3 font-semibold">{b.name}</td>
                <td>{!b.token_hash ? <span className="text-neutral-500">Not paired</span> : online ? <span className="text-emerald-600">● Online</span> : <span className="text-neutral-500">○ Offline</span>}</td>
                <td className="font-mono text-lg tracking-widest">{b.pair_code ?? '—'}</td>
                <td className="text-right">
                  <ActionButton action={resetPairCode.bind(null, b.id)} label="New pair code" confirm="This unpairs the current kiosk device. Continue?" />
                </td>
              </tr>
            );
          })}
          {!booths?.length && <tr><td colSpan={4} className="py-6 text-neutral-500">No booths yet.</td></tr>}
        </tbody>
      </table>
      <h2 className="mt-10 text-lg font-bold">Add a booth</h2>
      <ActionForm action={createBooth} submit="Create booth" className="mt-3">
        <Input label="Name" name="name" placeholder="Booth 1" required />
        <Input label="Staff PIN (4-6 digits)" name="pin" inputMode="numeric" pattern="\d{4,6}" required />
      </ActionForm>
    </>
  );
}
