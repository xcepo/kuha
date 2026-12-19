'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/browser';

export function DemoDashboardButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        className="rounded-full border-2 border-neutral-900 px-8 py-4 text-lg font-bold dark:border-white"
        onClick={async () => {
          const { error } = await createBrowserClient().auth.signInWithPassword({
            email: process.env.NEXT_PUBLIC_DEMO_EMAIL ?? '',
            password: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? '',
          });
          if (error) return setError('Demo dashboard is unavailable right now.');
          router.push('/dashboard');
        }}
      >
        Try the dashboard
      </button>
      {error && <p className="w-full text-sm text-red-600" role="alert">{error}</p>}
    </>
  );
}
