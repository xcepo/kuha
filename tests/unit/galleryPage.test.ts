import { test, expect } from 'vitest';
import { loadGallery } from '@/lib/server/gallery';

const GID = 'abcdefghijklmnopqrstuv';
const now = new Date('2026-12-19T10:00:00Z');

/** Minimal stand-in for the Supabase query builder: each table returns fixed rows. */
function fakeDb(session: object | null, photos: { path: string; kind: string }[] = []) {
  const builder = (rows: unknown) => {
    const b = {
      select: () => b, eq: () => b, order: () => b,
      maybeSingle: async () => ({ data: rows }),
      then: (ok: (v: unknown) => void) => ok({ data: rows }),
    };
    return b;
  };
  return {
    from: (t: string) => builder(t === 'sessions' ? session : photos),
    storage: {
      from: () => ({
        createSignedUrls: async (paths: string[], _ttl: number, opts?: { download?: boolean }) => ({
          data: paths.map((p) => ({ path: p, signedUrl: `https://signed/${p}${opts?.download ? '?download' : ''}` })),
        }),
      }),
    },
  };
}

test('unknown id → notfound', async () => expect(await loadGallery(fakeDb(null) as never, GID, now)).toEqual({ status: 'notfound' }));

test('malformed id → notfound without querying', async () =>
  expect(await loadGallery({} as never, '../etc', now)).toEqual({ status: 'notfound' }));

test('expired → expired', async () => {
  const db = fakeDb({ id: 's1', expires_at: '2026-12-19T09:59:59Z', studios: { name: 'S' } });
  expect(await loadGallery(db as never, GID, now)).toEqual({ status: 'expired' });
});

test('valid → ok with signed view and download URLs, composite first', async () => {
  const db = fakeDb({ id: 's1', expires_at: '2027-01-18T00:00:00Z', studios: { name: 'Snap Studio' } }, [
    { path: 'a/s1/shot.jpg', kind: 'shot' },
    { path: 'a/s1/comp.jpg', kind: 'composite' },
  ]);
  expect(await loadGallery(db as never, GID, now)).toEqual({
    status: 'ok',
    studioName: 'Snap Studio',
    expiresAt: '2027-01-18T00:00:00Z',
    photos: [
      { kind: 'composite', url: 'https://signed/a/s1/comp.jpg', downloadUrl: 'https://signed/a/s1/comp.jpg?download' },
      { kind: 'shot', url: 'https://signed/a/s1/shot.jpg', downloadUrl: 'https://signed/a/s1/shot.jpg?download' },
    ],
  });
});
