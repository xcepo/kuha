'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { composite, printSheet } from '@/lib/kiosk/compose';
import { enqueue, pending } from '@/lib/kiosk/uploadQueue';
import type { SavedSession } from '@/lib/kiosk/sessionStore';
import { toStickers, type PlacedSticker } from './Review';

export function DoneScreen({ session, shots, frame, stickers, onUpdate, onUploadNow, onFinish }: {
  session: SavedSession;
  shots: ImageBitmap[];
  frame: ImageBitmap | null;
  stickers: PlacedSticker[];
  onUpdate: (patch: Partial<SavedSession>) => void;
  onUploadNow: () => void;
  onFinish: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const galleryUrl = typeof window === 'undefined' ? '' : `${location.origin}/g/${session.galleryId}`;
  const printsLeft = session.prints - (session.printsUsed ?? 0);

  useEffect(() => {
    QRCode.toDataURL(galleryUrl, { width: 480, margin: 1 }).then(setQr);
  }, [galleryUrl]);

  // Build the final composite once; enqueue it under a stable id.
  useEffect(() => {
    if (!session.preset || !shots.length) return;
    let cancelled = false;
    const urls: string[] = [];
    (async () => {
      const blob = await composite(shots, session.preset!, frame, session.filter, await toStickers(stickers));
      const sheetBlob = await printSheet(blob, session.preset!);
      if (cancelled) return;
      urls.push(URL.createObjectURL(blob), URL.createObjectURL(sheetBlob));
      setPreview(urls[0]);
      setSheet(urls[1]);
      const id = session.compositeId ?? crypto.randomUUID();
      if (!session.compositeId) onUpdate({ compositeId: id });
      await enqueue({ id, sessionId: session.sessionId, kind: 'composite', blob });
      onUploadNow();
    })();
    return () => {
      cancelled = true;
      urls.forEach(URL.revokeObjectURL);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compose once per shots/frame
  }, [shots, frame]);

  useEffect(() => {
    const check = () => pending(session.sessionId).then((p) => setLeft(p.length));
    check();
    const t = setInterval(check, 2000);
    return () => clearInterval(t);
  }, [session.sessionId]);

  if (!shots.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center">
        <h1 className="text-5xl font-black">Thank you!</h1>
        <p className="mt-4 text-neutral-400">No photos were taken this session.</p>
        <button className="mt-10 rounded-xl bg-neutral-800 px-6 py-3" onClick={onFinish}>Finish</button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 p-6 md:flex-row">
      {preview && <img src={preview} alt="Your final photo" className="max-h-[70vh] rounded-lg shadow-2xl" data-testid="final-photo" />}
      <div className="flex max-w-sm flex-col items-center text-center">
        <h1 className="text-5xl font-black">Thank you!</h1>
        <p className="mt-3 text-lg text-neutral-300">Scan to download your photos</p>
        {qr && <img src={qr} alt="QR code to your photo gallery" className="mt-4 w-64 rounded-xl bg-white p-2" data-testid="gallery-qr" data-url={galleryUrl} />}
        <p className="mt-2 text-sm text-neutral-500" aria-live="polite">
          {left === null ? '' : left > 0 ? `Uploading ${left} photo${left > 1 ? 's' : ''}… they'll appear in your gallery soon.` : 'All photos uploaded.'}
        </p>
        <button
          className="mt-6 w-full rounded-2xl bg-rose-500 py-4 text-xl font-bold disabled:opacity-40"
          disabled={!sheet || printsLeft <= 0}
          onClick={() => {
            onUpdate({ printsUsed: (session.printsUsed ?? 0) + 1 });
            window.print();
          }}
        >
          {printsLeft > 0 ? `Print (${printsLeft} left)` : 'Printed'}
        </button>
        <button className="mt-3 w-full rounded-2xl bg-neutral-800 py-4 text-lg font-semibold" onClick={onFinish}>Finish</button>
      </div>
      {sheet && createPortal(<div id="print-sheet"><img src={sheet} alt="" /></div>, document.body)}
    </div>
  );
}
