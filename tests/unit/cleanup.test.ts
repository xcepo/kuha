import { test, expect } from 'vitest';
import { cleanupExpired } from '@/lib/server/cleanup';

/** Records what cleanup does to a fake database holding `expired` sessions with 2 photos each. */
function fakeDb(expired: number) {
  const log: string[] = [];
  let left = Array.from({ length: expired }, (_, i) => `s${i}`);
  const q = (table: string) => {
    let op = 'select';
    let ids: string[] = [];
    let limit = Infinity;
    const b = {
      select: () => b,
      lt: () => b,
      is: () => b,
      limit: (n: number) => ((limit = n), b),
      in: (_c: string, v: string[]) => ((ids = v), b),
      delete: () => ((op = 'delete'), b),
      update: (v: object) => ((op = `update ${JSON.stringify(Object.keys(v))}`), b),
      then: (ok: (r: unknown) => void) => {
        if (table === 'sessions' && op === 'select') return ok({ data: left.slice(0, limit).map((id) => ({ id })) });
        if (table === 'photos' && op === 'select') return ok({ data: ids.flatMap((id) => [{ path: `${id}/a.jpg` }, { path: `${id}/b.jpg` }]) });
        log.push(`${table} ${op} ${ids.length}`);
        if (table === 'sessions' && op.startsWith('update')) left = left.filter((id) => !ids.includes(id));
        return ok({ error: null });
      },
    };
    return b;
  };
  return {
    log,
    db: { from: q, storage: { from: () => ({ remove: async (p: string[]) => (log.push(`storage remove ${p.length}`), { error: null }) }) } },
  };
}

test('expired sessions keep their rows (sales history); only photos are deleted', async () => {
  const { db, log } = fakeDb(3);
  expect(await cleanupExpired(db as never, new Date())).toEqual({ sessionsPurged: 3, photosDeleted: 6 });
  expect(log.some((l) => l.startsWith('sessions delete'))).toBe(false);
  expect(log).toContain('photos delete 3');
  expect(log).toContain('sessions update ["purged_at"] 3');
});

test('keeps going until the backlog is empty, past one page', async () => {
  const { db } = fakeDb(2500);
  expect((await cleanupExpired(db as never, new Date())).sessionsPurged).toBe(2500);
});
