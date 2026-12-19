'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraStatus = 'starting' | 'ready' | 'unavailable';

const START_TIMEOUT_MS = 15_000;

/** Any webcam, or a real camera through an HDMI capture card (it shows up as a webcam). */
export function useCamera(active: boolean) {
  const videoEl = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('starting');

  // The stream and the <video> element can become available in either order; attach when both exist.
  const attach = useCallback((v: HTMLVideoElement | null) => {
    const stream = streamRef.current;
    if (!v || !stream || v.srcObject === stream) return;
    v.srcObject = stream;
    v.play().then(
      () => setStatus('ready'),
      () => {}, // interrupted by unmount; the next attach retries
    );
  }, []);

  const videoRef = useCallback(
    (el: HTMLVideoElement | null) => {
      videoEl.current = el;
      attach(el);
    },
    [attach],
  );

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    // A permission prompt nobody answers must not leave the customer on "Starting camera…" forever.
    const timeout = setTimeout(() => {
      if (!cancelled && !streamRef.current?.active) setStatus('unavailable');
    }, START_TIMEOUT_MS);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera API');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 3840 }, height: { ideal: 2160 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        // camera or capture card unplugged mid-session
        stream.getVideoTracks().forEach((t) => t.addEventListener('ended', () => !cancelled && setStatus('unavailable')));
        attach(videoEl.current);
      } catch {
        if (!cancelled) setStatus('unavailable');
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setStatus('starting');
    };
  }, [active, attach]);

  /** Grabs the current frame as a JPEG, mirrored to match the selfie-style preview. */
  async function grab(): Promise<Blob> {
    const v = videoEl.current;
    if (!v || !v.videoWidth) throw new Error('no camera frame');
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('capture failed'))), 'image/jpeg', 0.92));
  }

  const fail = useCallback(() => setStatus('unavailable'), []);

  return { videoRef, status, grab, fail };
}
