import Link from 'next/link';
import { Suspense } from 'react';
import { getStudio } from '@/lib/dashboard/studio';
import { SignOut } from './SignOut';

const NAV = [
  ['/dashboard', 'Overview'],
  ['/dashboard/sessions', 'Sessions & sales'],
  ['/dashboard/booths', 'Booths'],
  ['/dashboard/packages', 'Packages'],
  ['/dashboard/frames', 'Frames'],
] as const;

export const metadata = { title: 'Dashboard — Kuha', robots: { index: false } };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-neutral-200 p-3 md:w-56 md:flex-col md:border-b-0 md:border-r dark:border-neutral-800">
        <Link href="/" className="mb-0 mr-4 px-3 py-2 text-xl font-black md:mb-4">Kuha</Link>
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-900">{label}</Link>
        ))}
        <Link href="/kiosk" className="whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-900">Open kiosk ↗</Link>
        <div className="md:mt-auto"><SignOut /></div>
      </nav>
      <div className="flex-1 p-6 md:p-10">
        <Suspense fallback={null}><DemoBanner /></Suspense>
        <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}

async function DemoBanner() {
  const { isDemo } = await getStudio();
  if (!isDemo) return null;
  return (
    <p className="mb-6 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900">
      You&apos;re viewing the read-only demo studio. <Link href="/login" className="font-semibold underline">Sign up</Link> to run your own.
    </p>
  );
}
