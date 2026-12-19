'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kioskFetch, clockOffset, uploader, KioskApiError, type KioskConfig, type StartedSession } from '@/lib/kiosk/api';
import { sessionStore as boothSessionStore, demoSessionStore, boothStore, type SavedSession, type KioskStep, type BoothCredentials } from '@/lib/kiosk/sessionStore';
import { getTimerState, serverNow, canCapture } from '@/lib/kiosk/timer';
import { LAYOUTS, type Preset } from '@/lib/kiosk/layouts';
import { enqueue, flush, startAutoFlush } from '@/lib/kiosk/uploadQueue';
import { saveShot, loadShot, clearShots } from '@/lib/kiosk/shotCache';
import { useCamera } from './useCamera';
import { PinPad } from './PinPad';
import { TimerBar } from './TimerBar';
import { CameraStage } from './CameraStage';
import { Review, type PlacedSticker } from './Review';
import { DoneScreen } from './DoneScreen';

export type KioskMode =
  | { kind: 'booth' }
  /** Demo: credentials and session come from the demo endpoint, no pairing or PIN. */
  | { kind: 'demo'; booth: BoothCredentials; startDemo: () => Promise<{ booth: BoothCredentials; session: StartedSession }> };

async function bitmapFromUrl(url: string) {
  return createImageBitmap(await (await fetch(url)).blob());
}

export function KioskApp({ mode }: { mode: KioskMode }) {
  const sessionStore = mode.kind === 'demo' ? demoSessionStore : boothSessionStore;
  const [booth, setBooth] = useState<BoothCredentials | null>(null);
  const [config, setConfig] = useState<KioskConfig | null>(null);
  const [session, setSession] = useState<SavedSession | null>(null);
  const [step, setStep] = useState<KioskStep | 'loading'>('loading');
  const [shots, setShots] = useState<ImageBitmap[]>([]);
  const [frame, setFrame] = useState<ImageBitmap | null>(null);
  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [captureSlots, setCaptureSlots] = useState<number[]>([]);
  const [dialog, setDialog] = useState<'start' | 'extend' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [packageId, setPackageId] = useState<string | null>(null);
  const [now, setNow] = useState(0); // set by the ticker below; 0 = not yet known (also during prerender)

  const camera = useCamera(step === 'capture');
  // CameraStage's capture loop outlives renders; it reads the latest session through this ref.
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    const t = setInterval(() => setNow(serverNow(clockOffset())), 250);
    return () => clearInterval(t);
  }, []);

  const timer = useMemo(() => (session && now ? getTimerState(session.endsAt, now) : null), [session, now]);

  const update = useCallback((patch: Partial<SavedSession>) => {
    setSession((s) => {
      if (!s) return s;
      const next = { ...s, ...patch };
      sessionStore.save(next);
      return next;
    });
    if (patch.step) setStep(patch.step);
  }, [sessionStore]);

  const loadShots = useCallback(async (ids: string[]) => {
    const bitmaps = await Promise.all(ids.map(async (id) => {
      const blob = id ? await loadShot(id) : undefined;
      return blob ? createImageBitmap(blob) : null;
    }));
    setShots(bitmaps.filter((b): b is ImageBitmap => !!b));
  }, []);

  const begin = useCallback((s: StartedSession) => {
    const saved: SavedSession = {
      sessionId: s.sessionId, galleryId: s.galleryId, endsAt: s.endsAt, retakeLimit: s.retakeLimit, prints: s.prints,
      step: 'consent', preset: null, frameId: null, shotIds: [], retakesUsed: 0, filter: 'none',
    };
    sessionStore.save(saved);
    setSession(saved);
    setShots([]);
    setStickers([]);
    setFrame(null);
    setStep('consent');
  }, [sessionStore]);

  async function resume(b: BoothCredentials, saved: SavedSession) {
    const fresh = await kioskFetch<StartedSession>(`/api/kiosk/session/${saved.sessionId}`, b);
    const resumed: SavedSession = { ...saved, endsAt: fresh.endsAt, step: saved.step === 'capture' ? 'review' : saved.step };
    if (resumed.step === 'review' && !resumed.shotIds.some(Boolean)) resumed.step = 'capture';
    sessionStore.save(resumed);
    setSession(resumed);
    await loadShots(resumed.shotIds);
    if (resumed.preset) setCaptureSlots(LAYOUTS[resumed.preset].slots.map((_, i) => i).filter((i) => !resumed.shotIds[i]));
    setStep(resumed.step);
  }

  // Boot: pairing, config, and resume of an interrupted session.
  useEffect(() => {
    (async () => {
      try {
        const saved = sessionStore.load();
        if (mode.kind === 'demo') {
          // demo credentials are never written to boothStore, so a real kiosk's pairing is untouched
          const demo = saved ? null : await mode.startDemo();
          const b = demo?.booth ?? mode.booth;
          setBooth(b);
          setConfig(await kioskFetch<KioskConfig>('/api/kiosk/config', b));
          if (demo) return begin(demo.session);
          await resume(b, saved!);
          return;
        }
        const b = boothStore.load();
        if (!b) return setStep('pair');
        setBooth(b);
        setConfig(await kioskFetch<KioskConfig>('/api/kiosk/config', b));
        if (saved) await resume(b, saved);
        else setStep('idle');
      } catch (e) {
        if (e instanceof KioskApiError && e.status === 401) {
          boothStore.clear();
          return setStep('pair');
        }
        if (e instanceof KioskApiError && e.status === 404) sessionStore.clear();
        setError(e instanceof Error ? e.message : 'Could not reach the server');
        setStep(mode.kind === 'demo' || boothStore.load() ? 'idle' : 'pair');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once
  }, []);

  useEffect(() => (booth ? startAutoFlush(uploader(booth)) : undefined), [booth]);

  useEffect(() => {
    let off = false;
    const url = config?.frames.find((f) => f.id === session?.frameId)?.url;
    (url ? bitmapFromUrl(url) : Promise.resolve(null)).then(
      (b) => !off && setFrame(b),
      () => !off && setFrame(null),
    );
    return () => {
      off = true;
    };
  }, [config, session?.frameId]);

  async function pair(code: string) {
    setError(null);
    try {
      const b = await kioskFetch<BoothCredentials>('/api/kiosk/pair', null, { body: { pairCode: code } });
      boothStore.save(b);
      setBooth(b);
      setConfig(await kioskFetch<KioskConfig>('/api/kiosk/config', b));
      setStep('idle');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pairing failed');
    }
  }

  async function startWithPin(pin: string) {
    setError(null);
    try {
      begin(await kioskFetch<StartedSession>('/api/kiosk/session', booth, { body: { pin, packageId } }));
      setDialog(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start');
    }
  }

  async function extendWithPin(pin: string, minutes: number) {
    setError(null);
    try {
      const s = await kioskFetch<StartedSession>(`/api/kiosk/session/${session!.sessionId}/extend`, booth, { body: { pin, minutes } });
      update({ endsAt: s.endsAt });
      setDialog(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not extend');
    }
  }

  function pickLayout(preset: Preset, frameId: string | null) {
    setCaptureSlots(LAYOUTS[preset].slots.map((_, i) => i));
    update({ preset, frameId, shotIds: [], step: 'capture' });
  }

  async function onShot(slot: number, blob: Blob) {
    const id = crypto.randomUUID();
    await saveShot(id, blob);
    await enqueue({ id, sessionId: session!.sessionId, kind: 'shot', blob });
    if (booth) void flush(uploader(booth)); // upload now; auto-flush retries if offline
    setSession((s) => {
      if (!s) return s;
      const shotIds = [...s.shotIds];
      shotIds[slot] = id;
      const next = { ...s, shotIds };
      sessionStore.save(next);
      void loadShots(shotIds);
      return next;
    });
  }

  function finish() {
    if (session) void clearShots(session.shotIds.filter(Boolean));
    sessionStore.clear();
    setSession(null);
    setShots([]);
    setStickers([]);
    setPackageId(null);
    if (mode.kind === 'demo') {
      window.location.reload();
      return;
    }
    setStep('idle');
  }

  const showTimer = session && timer && ['consent', 'layout', 'capture', 'review', 'done', 'nocamera'].includes(step);
  const studioName = config?.booth.studios?.name ?? 'Kuha';

  return (
    <main className="flex h-dvh flex-col bg-neutral-950 text-white select-none">
      {showTimer && <TimerBar state={timer} onStaff={mode.kind === 'booth' ? () => { setError(null); setDialog('extend'); } : undefined} />}

      {step === 'loading' && <Center><p className="text-neutral-400">Loading…</p></Center>}

      {step === 'pair' && <PairScreen onPair={pair} error={error} />}

      {step === 'idle' && (
        <Center>
          <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">{config?.booth.name}</p>
          <h1 className="my-4 text-6xl font-black">{studioName}</h1>
          <p className="text-xl text-neutral-300">Welcome! Ask our staff to start your session.</p>
          {error && !dialog && <p className="mt-4 text-red-400" role="alert">{error}</p>}
          {mode.kind === 'demo' ? (
            <button className="mt-16 rounded-full bg-rose-500 px-10 py-4 text-xl font-bold" onClick={() => location.reload()}>Start the demo</button>
          ) : (
            <button className="mt-16 rounded-xl bg-neutral-800 px-6 py-3 text-neutral-300" onClick={() => { setError(null); setDialog('start'); }}>Staff: start session</button>
          )}
        </Center>
      )}

      {step === 'consent' && (
        <Center>
          <h1 className="text-4xl font-black">Before we start</h1>
          <p className="mt-6 max-w-xl text-lg text-neutral-300">
            This booth takes photos of you. They are stored privately and shared only through your QR code link,
            which stops working after {config?.booth.studios?.is_demo ? '24 hours' : '30 days'}, when the photos are deleted.
            We follow the Data Privacy Act of 2012 (RA 10173).
          </p>
          <button className="mt-10 rounded-full bg-rose-500 px-12 py-5 text-2xl font-bold" onClick={() => update({ step: 'layout' })}>I agree, let&apos;s go!</button>
        </Center>
      )}

      {step === 'layout' && (
        <div className="flex-1 overflow-auto p-8">
          <h1 className="mb-6 text-center text-4xl font-black">Pick your layout</h1>
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 md:grid-cols-3">
            {config?.frames.map((f) => (
              <LayoutCard key={f.id} title={f.name} subtitle={LAYOUTS[f.preset].label} preset={f.preset} img={f.url} onPick={() => pickLayout(f.preset, f.id)} />
            ))}
            {(Object.keys(LAYOUTS) as Preset[]).map((p) => (
              <LayoutCard key={p} title={LAYOUTS[p].label} subtitle="No frame" preset={p} onPick={() => pickLayout(p, null)} />
            ))}
          </div>
        </div>
      )}

      {step === 'capture' && session?.preset && timer && (camera.status === 'unavailable' ? (
        <Center>
          <h1 className="text-4xl font-black">Camera not available</h1>
          <p className="mt-4 text-xl text-neutral-300">Please call our staff.</p>
          <button className="mt-8 rounded-xl bg-neutral-800 px-6 py-3" onClick={() => location.reload()}>Try again</button>
        </Center>
      ) : (
        <CameraStage
          key={captureSlots.join(',')}
          videoRef={camera.videoRef}
          ready={camera.status === 'ready'}
          slots={captureSlots}
          total={LAYOUTS[session.preset].slots.length}
          canCapture={canCapture(timer)}
          grab={camera.grab}
          onShot={onShot}
          onCameraError={camera.fail}
          onFinished={() => update({ step: sessionRef.current?.shotIds.some(Boolean) ? 'review' : 'done' })}
        />
      ))}

      {step === 'review' && session?.preset && timer && (
        <Review
          shots={shots}
          preset={session.preset}
          frame={frame}
          filter={session.filter}
          onFilter={(filter) => update({ filter })}
          stickers={stickers}
          onStickers={setStickers}
          retakesLeft={session.retakeLimit - session.retakesUsed}
          canRetake={canCapture(timer)}
          onRetake={(slot) => {
            setCaptureSlots([slot]);
            update({ retakesUsed: session.retakesUsed + 1, step: 'capture' });
          }}
          onDone={() => update({ step: 'done' })}
        />
      )}

      {step === 'done' && session && (
        <DoneScreen session={session} shots={shots} frame={frame} stickers={stickers} onUpdate={update} onUploadNow={() => booth && void flush(uploader(booth))} onFinish={finish} />
      )}

      {dialog === 'start' && (
        <PinPad title="Start a session" error={error} onCancel={() => setDialog(null)} onSubmit={startWithPin}>
          <div className="mt-4 grid gap-2">
            {config?.packages.map((p) => (
              <button key={p.id} className={`rounded-xl border-2 px-4 py-3 text-left ${packageId === p.id ? 'border-emerald-600 bg-emerald-50' : 'border-neutral-200'}`} onClick={() => setPackageId(p.id)}>
                <b>{p.name}</b> <span className="text-neutral-500">· {p.minutes} min · ₱{p.price_php}</span>
              </button>
            ))}
            {!config?.packages.length && <p className="text-sm text-neutral-500">No packages yet. Add one in the dashboard.</p>}
          </div>
        </PinPad>
      )}

      {dialog === 'extend' && <ExtendDialog error={error} onCancel={() => setDialog(null)} onSubmit={extendWithPin} />}
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">{children}</div>;
}

function LayoutCard({ title, subtitle, preset, img, onPick }: { title: string; subtitle: string; preset: Preset; img?: string | null; onPick: () => void }) {
  const l = LAYOUTS[preset];
  return (
    <button className="group flex flex-col items-center rounded-3xl bg-neutral-900 p-5 hover:bg-neutral-800" onClick={onPick}>
      <div className="relative h-56 bg-white" style={{ aspectRatio: `${l.width} / ${l.height}` }}>
        {l.slots.map((s, i) => (
          <div key={i} className="absolute bg-neutral-300" style={{ left: `${(s.x / l.width) * 100}%`, top: `${(s.y / l.height) * 100}%`, width: `${(s.w / l.width) * 100}%`, height: `${(s.h / l.height) * 100}%` }} />
        ))}
        {img && <img src={img} alt="" className="absolute inset-0 h-full w-full" />}
      </div>
      <span className="mt-4 text-lg font-bold">{title}</span>
      <span className="text-sm text-neutral-400">{subtitle}</span>
    </button>
  );
}

function PairScreen({ onPair, error }: { onPair: (code: string) => void; error: string | null }) {
  const [code, setCode] = useState('');
  return (
    <Center>
      <h1 className="text-4xl font-black">Pair this kiosk</h1>
      <p className="mt-3 text-neutral-400">Enter the pair code from your dashboard (Booths page).</p>
      <form className="mt-8 flex gap-3" onSubmit={(e) => { e.preventDefault(); onPair(code); }}>
        <input
          className="w-56 rounded-xl bg-neutral-800 px-4 py-3 text-center font-mono text-2xl uppercase tracking-widest"
          value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} aria-label="Pair code" autoFocus
        />
        <button className="rounded-xl bg-emerald-600 px-6 font-bold">Pair</button>
      </form>
      {error && <p className="mt-4 text-red-400" role="alert">{error}</p>}
    </Center>
  );
}

function ExtendDialog({ error, onCancel, onSubmit }: { error: string | null; onCancel: () => void; onSubmit: (pin: string, minutes: number) => void }) {
  const [minutes, setMinutes] = useState(5);
  return (
    <PinPad title="Add time" error={error} onCancel={onCancel} onSubmit={(pin) => onSubmit(pin, minutes)}>
      <div className="mt-4 flex gap-2">
        {[5, 10, 15].map((m) => (
          <button key={m} className={`flex-1 rounded-xl border-2 py-2 ${minutes === m ? 'border-emerald-600 bg-emerald-50' : 'border-neutral-200'}`} onClick={() => setMinutes(m)}>+{m} min</button>
        ))}
      </div>
    </PinPad>
  );
}
