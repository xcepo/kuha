const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60_000;

/** Stops a customer at the kiosk from guessing the staff PIN to extend their time. */
export function isPinLocked(lockedUntil: string | null, now: Date): boolean {
  return !!lockedUntil && Date.parse(lockedUntil) > now.getTime();
}

export function afterPinAttempt(ok: boolean, failures: number, now: Date) {
  if (ok) return { pin_failures: 0, pin_locked_until: null };
  if (failures + 1 >= MAX_FAILURES) return { pin_failures: 0, pin_locked_until: new Date(now.getTime() + LOCK_MS).toISOString() };
  return { pin_failures: failures + 1, pin_locked_until: null };
}
