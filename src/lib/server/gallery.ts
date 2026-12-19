import { randomBytes } from 'node:crypto';

const DAY = 86_400_000;

/** 128-bit random, URL-safe: unguessable gallery link. */
export function newGalleryId(): string {
  return randomBytes(16).toString('base64url');
}

export function galleryExpiry(startedAt: Date, isDemo: boolean): Date {
  return new Date(startedAt.getTime() + (isDemo ? DAY : 30 * DAY));
}
