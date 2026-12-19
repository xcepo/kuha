import type { Preset } from './layouts';

export type KioskStep = 'pair' | 'idle' | 'consent' | 'layout' | 'capture' | 'review' | 'done' | 'nocamera';

export type PlacedSticker = { src: string; x: number; y: number; size: number }; // canvas pixels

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
  stickers?: PlacedSticker[]; // saved so a reload on review/done keeps them
};

const RESUME_GRACE_MS = 60 * 60_000; // after this, an abandoned session is dropped instead of resumed

export function makeSessionStore(key: string) {
  return {
    save(s: SavedSession) {
      localStorage.setItem(key, JSON.stringify(s));
    },
    load(now = Date.now()): SavedSession | null {
      try {
        const s = JSON.parse(localStorage.getItem(key) ?? 'null') as SavedSession | null;
        if (!s || Date.parse(s.endsAt) + RESUME_GRACE_MS < now) return null;
        return s;
      } catch {
        return null;
      }
    },
    clear() {
      localStorage.removeItem(key);
    },
  };
}

export const sessionStore = makeSessionStore('kuha.session');
/** Separate key so trying the demo on a real kiosk never touches its session. */
export const demoSessionStore = makeSessionStore('kuha.demo.session');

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
