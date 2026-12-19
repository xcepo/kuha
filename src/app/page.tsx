import Link from 'next/link';
import { DemoDashboardButton } from './DemoDashboardButton';

const FEATURES = [
  ['Runs the whole session', 'Paid-time countdown, layout pick, 3-2-1 shots, retakes, filters and stickers. Customers do it themselves.'],
  ['Prints and shares', 'Prints 4x6 sheets and 2x6 strips, then shows a QR code to a private download gallery.'],
  ['Never loses photos', 'Photos are saved on the kiosk first and upload when the mall Wi-Fi comes back.'],
  ['Any camera', 'A laptop webcam, or a real camera through an HDMI capture card for studio quality.'],
  ['Owner dashboard', 'Frames, packages, booths, and daily sales in Philippine time.'],
  ['Privacy built in', 'Consent screen, unguessable gallery links, and automatic deletion after 30 days.'],
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-rose-500">Kuha</p>
      <h1 className="mt-4 max-w-3xl text-5xl font-black leading-tight md:text-6xl">The software behind your self-photo studio.</h1>
      <p className="mt-6 max-w-2xl text-xl text-neutral-600 dark:text-neutral-400">
        A kiosk that runs each customer&apos;s session from timer to print, and a dashboard for the owner. It runs in a browser on any studio computer.
      </p>
      <div className="mt-10 flex flex-wrap gap-4">
        <Link href="/kiosk/demo" className="rounded-full bg-rose-500 px-8 py-4 text-lg font-bold text-white">Try the kiosk</Link>
        <DemoDashboardButton />
      </div>
      <p className="mt-3 text-sm text-neutral-500">The kiosk demo uses your webcam. Demo photos are deleted after 24 hours.</p>

      <section className="mt-20 grid gap-6 md:grid-cols-3">
        {FEATURES.map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-neutral-200 p-6 dark:border-neutral-800">
            <h2 className="font-bold">{title}</h2>
            <p className="mt-2 text-neutral-600 dark:text-neutral-400">{body}</p>
          </div>
        ))}
      </section>

      <section className="mt-20 rounded-3xl bg-neutral-900 p-10 text-white">
        <h2 className="text-3xl font-black">₱499 per booth / month</h2>
        <p className="mt-2 text-neutral-300">Unlimited sessions and photos. 14-day free trial.</p>
        <Link href="/login" className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-bold text-neutral-900">Create your studio</Link>
      </section>
    </main>
  );
}
