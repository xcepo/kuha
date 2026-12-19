import { test, expect, beforeEach } from 'vitest';
import { sessionStore, type SavedSession } from '@/lib/kiosk/sessionStore';

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
} as Storage;
beforeEach(() => mem.clear());

const s: SavedSession = {
  sessionId: 's1', galleryId: 'g1', endsAt: '2026-12-19T10:15:00.000Z', retakeLimit: 2, prints: 1,
  step: 'capture', preset: 'strip4', frameId: null, shotIds: ['a', 'b'], retakesUsed: 0, filter: 'none',
};

test('save then load round-trips', () => {
  sessionStore.save(s);
  expect(sessionStore.load(Date.parse('2026-12-19T10:10:00Z'))).toEqual(s);
});

test('clear removes the session', () => {
  sessionStore.save(s);
  sessionStore.clear();
  expect(sessionStore.load(Date.parse('2026-12-19T10:10:00Z'))).toBeNull();
});

test('a session ended over an hour ago is not resumed', () => {
  sessionStore.save(s);
  expect(sessionStore.load(Date.parse('2026-12-19T11:16:00Z'))).toBeNull();
});

test('corrupt storage loads as null', () => {
  localStorage.setItem('kuha.session', '{not json');
  expect(sessionStore.load()).toBeNull();
});
