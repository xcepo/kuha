'use client';
import { useEffect, useRef, useState } from 'react';
import { FILTERS, composite, type Sticker } from '@/lib/kiosk/compose';
import { LAYOUTS, type Preset } from '@/lib/kiosk/layouts';

export const STICKERS = ['heart', 'star', 'crown', 'sparkle'].map((n) => `/stickers/${n}.svg`);
import type { PlacedSticker } from '@/lib/kiosk/sessionStore';
export type { PlacedSticker };

async function loadBitmap(src: string): Promise<ImageBitmap> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return createImageBitmap(img);
}

export async function toStickers(placed: PlacedSticker[]): Promise<Sticker[]> {
  return Promise.all(placed.map(async (p) => ({ img: await loadBitmap(p.src), x: p.x - p.size / 2, y: p.y - p.size / 2, w: p.size, h: p.size })));
}

/** New stickers start at the center, then cascade diagonally outward (5 spots, then repeat) so they don't stack. */
function newSticker(src: string, count: number, w: number, h: number): PlacedSticker {
  const size = w / 4;
  const step = [0, 1, -1, 2, -2][count % 5] * (size / 2);
  return { src, x: w / 2 + step, y: h / 2 + step, size };
}

/** Pick a filter, place stickers, retake a shot. */
export function Review({ shots, preset, frame, filter, onFilter, stickers, onStickers, retakesLeft, canRetake, onRetake, onDone }: {
  shots: ImageBitmap[];
  preset: Preset;
  frame: ImageBitmap | null;
  filter: string;
  onFilter: (f: string) => void;
  stickers: PlacedSticker[];
  onStickers: (s: PlacedSticker[]) => void;
  retakesLeft: number;
  canRetake: boolean;
  onRetake: (slot: number) => void;
  onDone: () => void;
}) {
  const layout = LAYOUTS[preset];
  const [preview, setPreview] = useState<string | null>(null);
  const [retakeMode, setRetakeMode] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    composite(shots, preset, frame, filter).then((b) => {
      if (cancelled) return;
      url = URL.createObjectURL(b);
      setPreview(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shots, preset, frame, filter]);

  const toCanvas = (e: React.PointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * layout.width, y: ((e.clientY - r.top) / r.height) * layout.height };
  };

  const onBoxClick = (e: React.PointerEvent) => {
    if (!retakeMode) return;
    const { x, y } = toCanvas(e);
    const slot = layout.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    if (slot >= 0) {
      setRetakeMode(false);
      onRetake(slot);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4 md:flex-row">
      <div className="flex flex-1 items-center justify-center">
        <div
          ref={boxRef}
          className={`relative h-full max-h-[75vh] touch-none ${retakeMode ? 'cursor-crosshair ring-4 ring-rose-500' : ''}`}
          style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
          onPointerDown={onBoxClick}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            const { x, y } = toCanvas(e);
            onStickers(stickers.map((s, i) => (i === drag.current ? { ...s, x, y } : s)));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {preview && <img src={preview} alt="Your photos" className="h-full w-full rounded-lg shadow-2xl" data-testid="review-preview" />}
          {stickers.map((s, i) => (
            <div
              key={i}
              className="absolute"
              style={{ left: `${((s.x - s.size / 2) / layout.width) * 100}%`, top: `${((s.y - s.size / 2) / layout.height) * 100}%`, width: `${(s.size / layout.width) * 100}%` }}
            >
              <img
                src={s.src}
                alt=""
                className="w-full cursor-move select-none"
                data-testid="placed-sticker"
                draggable={false}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  boxRef.current!.setPointerCapture(e.pointerId);
                  drag.current = i;
                }}
              />
              <button
                aria-label="Remove sticker"
                className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/80 text-xl font-bold text-white"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onStickers(stickers.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-4 text-white md:w-72">
        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-400">Filter</h3>
          <div className="grid grid-cols-2 gap-2">
            {FILTERS.map((f) => (
              <button key={f.id} className={`rounded-xl px-3 py-3 font-semibold ${filter === f.css ? 'bg-rose-500' : 'bg-neutral-800'}`} onClick={() => onFilter(f.css)}>
                {f.label}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-400">Stickers <span className="normal-case text-neutral-500">(drag to move, × to remove)</span></h3>
          <div className="grid grid-cols-4 gap-2">
            {STICKERS.map((src) => (
              <button key={src} className="rounded-xl bg-neutral-800 p-2" aria-label={`Add sticker ${src.split('/').pop()}`}
                onClick={() => onStickers([...stickers, newSticker(src, stickers.length, layout.width, layout.height)])}>
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        </section>
        <button
          className="rounded-xl bg-neutral-800 py-3 font-semibold disabled:opacity-40"
          disabled={!canRetake || retakesLeft <= 0}
          onClick={() => setRetakeMode((m) => !m)}
        >
          {retakeMode ? 'Tap the photo to retake' : `Retake a photo (${retakesLeft} left)`}
        </button>
        <button className="mt-auto rounded-2xl bg-emerald-500 py-5 text-2xl font-bold" onClick={onDone}>
          Done
        </button>
      </aside>
    </div>
  );
}
