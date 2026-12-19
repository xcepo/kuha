'use client';
import type { SavedSession } from '@/lib/kiosk/sessionStore';
import type { PlacedSticker } from './Review';

/** Print + QR come in Task 7. */
export function DoneScreen({ onFinish }: { session: SavedSession; shots: ImageBitmap[]; frame: ImageBitmap | null; stickers: PlacedSticker[]; onFinish: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center">
      <h1 className="text-5xl font-black">Thank you!</h1>
      <button className="mt-10 rounded-xl bg-neutral-800 px-6 py-3" onClick={onFinish}>Finish</button>
    </div>
  );
}
