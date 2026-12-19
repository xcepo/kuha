import type { Preset } from './layouts';

export type KioskStep = 'pair' | 'idle' | 'consent' | 'layout' | 'capture' | 'review' | 'done' | 'nocamera';

export type SavedSession = {
  sessionId: string;
  galleryId: string;
  endsAt: string;
  retakeLimit: number;
  prints: number;
  step: KioskStep;
  preset: Preset | null;
  frameId: string | null;
  shotIds: string[];
  retakesUsed: number;
  filter: string;
  compositeId?: string; // reused after a reload so the composite upload overwrites instead of duplicating
  printsUsed?: number;
};

const KEY = 'kuha.session';
const RESUME_GRACE_MS = 60 * 60_000; // after this, an abandoned session is dropped instead of resumed

export const sessionStore = {
  save(s: SavedSession) {
    localStorage.setItem(KEY, JSON.stringify(s));
  },
  load(now = Date.now()): SavedSession | null {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedSession | null;
      if (!s || Date.parse(s.endsAt) + RESUME_GRACE_MS < now) return null;
      return s;
    } catch {
      return null;
    }
  },
  clear() {
    localStorage.removeItem(KEY);
  },
};

export type BoothCredentials = { boothId: string; token: string };
const BOOTH_KEY = 'kuha.booth';

export const boothStore = {
  save: (b: BoothCredentials) => localStorage.setItem(BOOTH_KEY, JSON.stringify(b)),
  load(): BoothCredentials | null {
    try {
      return JSON.parse(localStorage.getItem(BOOTH_KEY) ?? 'null');
    } catch {
      return null;
    }
  },
  clear: () => localStorage.removeItem(BOOTH_KEY),
};
