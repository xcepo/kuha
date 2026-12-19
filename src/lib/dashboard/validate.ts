import { randomInt } from 'node:crypto';

export type PackageInput = { id?: string; name: string; minutes: number; pricePhp: number; retakeLimit: number; prints: number };

export function validatePin(pin: string): string | null {
  return /^\d{4,6}$/.test(pin) ? null : 'PIN must be 4 to 6 digits';
}

export function validatePackage(p: PackageInput): string | null {
  if (!p.name?.trim()) return 'Name is required';
  if (!Number.isInteger(p.minutes) || p.minutes < 1 || p.minutes > 120) return 'Minutes must be 1 to 120';
  const counts = [p.pricePhp, p.retakeLimit, p.prints];
  if (!counts.every((n) => Number.isInteger(n) && n >= 0)) return 'Price, retakes and prints must be 0 or more';
  return null;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1: easy to read off a screen

export function newPairCode(): string {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

export function validateFrameFile(f: { type: string; size: number }): string | null {
  if (f.type !== 'image/png') return 'Frame must be a PNG with a transparent area for the photos';
  if (f.size > 5 * 1024 * 1024) return 'Frame must be under 5 MB';
  return null;
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width/height from the IHDR chunk, used to warn when a frame doesn't match its layout's canvas. */
export function pngSize(buf: Uint8Array): { width: number; height: number } | null {
  if (buf.length < 24 || !PNG_SIG.every((b, i) => buf[i] === b)) return null;
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { width: v.getUint32(16), height: v.getUint32(20) };
}
