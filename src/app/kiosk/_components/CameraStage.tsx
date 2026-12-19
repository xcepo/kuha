'use client';
import { useEffect, useRef, useState } from 'react';
import type { RefCallback } from 'react';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Live preview + 3-2-1 countdown for each slot in `slots`. Stops as soon as canCapture turns false. */
export function CameraStage({ videoRef, ready, slots, total, canCapture, grab, onShot, onFinished, onCameraError }: {
  videoRef: RefCallback<HTMLVideoElement>;
  ready: boolean;
  slots: number[];
  total: number;
  canCapture: boolean;
  grab: () => Promise<Blob>;
  onShot: (slot: number, blob: Blob) => Promise<void>;
  onFinished: () => void;
  onCameraError: () => void;
}) {
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [current, setCurrent] = useState(slots[0] ?? 0);
  const canRef = useRef(canCapture);
  useEffect(() => {
    canRef.current = canCapture;
  }, [canCapture]);

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    (async () => {
      for (const slot of slots) {
        setCurrent(slot);
        for (let n = 3; n > 0; n--) {
          if (cancelled || !canRef.current) break;
          setCount(n);
          await sleep(1000);
        }
        setCount(null);
        if (cancelled || !canRef.current) break;
        setFlash(true);
        let blob: Blob;
        try {
          blob = await grab();
        } catch {
          if (!cancelled) onCameraError();
          return;
        }
        await onShot(slot, blob);
        await sleep(250);
        setFlash(false);
        await sleep(900);
      }
      if (!cancelled) onFinished();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per start
  }, [running]);

  // timer ran out before the customer pressed start
  useEffect(() => {
    if (!canCapture && !running) onFinished();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCapture]);

  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
      <video ref={videoRef} className="h-full w-full -scale-x-100 object-contain" playsInline muted />
      {flash && <div className="pointer-events-none absolute inset-0 bg-white" />}
      {count !== null && (
        <div className="absolute inset-0 flex items-center justify-center text-[12rem] font-black text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)]" data-testid="countdown">
          {count}
        </div>
      )}
      <div className="absolute left-4 top-4 rounded-full bg-black/60 px-4 py-2 text-lg font-semibold text-white">
        Photo {current + 1} of {total}
      </div>
      {!running && ready && canCapture && (
        <button className="absolute bottom-10 rounded-full bg-rose-500 px-12 py-5 text-2xl font-bold text-white shadow-xl active:scale-95" onClick={() => setRunning(true)}>
          {slots.length === 1 && total > 1 ? 'Retake' : 'Start'}
        </button>
      )}
      {!ready && <p className="absolute text-white">Starting camera…</p>}
    </div>
  );
}
