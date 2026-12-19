export type TimerState = { remainingMs: number; warning: 'none' | '5min' | '1min'; ended: boolean };

const MIN = 60_000;

/** endsAt comes from the server; serverNowMs must be the server-corrected clock (see serverNow). */
export function getTimerState(endsAt: string, serverNowMs: number): TimerState {
  const remainingMs = Math.max(0, Date.parse(endsAt) - serverNowMs);
  const warning = remainingMs <= MIN ? '1min' : remainingMs <= 5 * MIN ? '5min' : 'none';
  return { remainingMs, warning, ended: remainingMs === 0 };
}

export function serverNow(offsetMs: number, deviceNowMs = Date.now()): number {
  return deviceNowMs + offsetMs;
}

/** Offset between server and device clocks, assuming the server stamped its Date header mid-request. */
export function computeOffset(serverDateHeaderMs: number, requestStartMs: number, responseEndMs: number): number {
  return serverDateHeaderMs - (requestStartMs + responseEndMs) / 2;
}

export function canCapture(state: TimerState): boolean {
  return !state.ended;
}
