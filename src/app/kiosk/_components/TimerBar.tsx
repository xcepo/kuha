'use client';
import type { TimerState } from '@/lib/kiosk/timer';

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function TimerBar({ state, onStaff }: { state: TimerState; onStaff?: () => void }) {
  const color = state.ended ? 'bg-red-600' : state.warning === '1min' ? 'bg-red-500 animate-pulse' : state.warning === '5min' ? 'bg-amber-500' : 'bg-neutral-800';
  return (
    <div className={`flex items-center justify-between px-5 py-2 text-white ${color}`} role="timer" aria-live="polite">
      <span className="text-sm font-medium">
        {state.ended ? "Time's up! You can still print and download your photos." : state.warning === '1min' ? '1 minute left!' : state.warning === '5min' ? '5 minutes left' : 'Time left'}
      </span>
      <span className="font-mono text-2xl font-bold tabular-nums" data-testid="time-left">{fmt(state.remainingMs)}</span>
      {onStaff && <button className="ml-4 rounded-lg bg-white/15 px-3 py-1 text-xs" onClick={onStaff}>Staff</button>}
    </div>
  );
}
