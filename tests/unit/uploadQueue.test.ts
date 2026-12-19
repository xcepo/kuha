import 'fake-indexeddb/auto';
import { test, expect, beforeEach } from 'vitest';
import { clear } from 'idb-keyval';
import { enqueue, pending, flush, type QueuedPhoto } from '@/lib/kiosk/uploadQueue';

const photo = (id: string, sessionId = 's1'): QueuedPhoto => ({ id, sessionId, kind: 'shot', blob: new Blob(['x']) });

beforeEach(() => clear());

test('item stays queued when upload fails', async () => {
  await enqueue(photo('a'));
  expect(await flush(async () => { throw new Error('offline'); })).toEqual({ uploaded: 0, failed: 1 });
  expect(await pending()).toHaveLength(1);
});

test('item removed after success', async () => {
  await enqueue(photo('a'));
  expect(await flush(async () => {})).toEqual({ uploaded: 1, failed: 0 });
  expect(await pending()).toHaveLength(0);
});

test('re-enqueue same id does not duplicate', async () => {
  await enqueue(photo('a'));
  await enqueue(photo('a'));
  expect(await pending()).toHaveLength(1);
});

test('one failure does not block the others', async () => {
  await enqueue(photo('a'));
  await enqueue(photo('b'));
  expect(await flush(async (p) => { if (p.id === 'a') throw new Error('x'); })).toEqual({ uploaded: 1, failed: 1 });
  expect((await pending()).map((p) => p.id)).toEqual(['a']);
});

test('pending filters by session', async () => {
  await enqueue(photo('a', 's1'));
  await enqueue(photo('b', 's2'));
  expect((await pending('s2')).map((p) => p.id)).toEqual(['b']);
});
