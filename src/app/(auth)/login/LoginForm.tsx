'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/browser';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(form: FormData) {
    setBusy(true);
    setError(null);
    setInfo(null);
    const supabase = createBrowserClient();
    const email = String(form.get('email'));
    const password = String(form.get('password'));
    const { data, error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { studio_name: String(form.get('studio') || 'My Studio') } } });
    setBusy(false);
    if (error) return setError(error.message);
    if (mode === 'signup' && !data.session) return setInfo('Check your email to confirm your account, then sign in.');
    const next = params.get('next');
    router.push(next?.startsWith('/dashboard') ? next : '/dashboard');
    router.refresh();
  }

  return (
    <form action={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-neutral-200 p-8 dark:border-neutral-800">
      <h1 className="text-2xl font-black">{mode === 'signin' ? 'Sign in to Kuha' : 'Create your studio'}</h1>
      {mode === 'signup' && <Field label="Studio name" name="studio" />}
      <Field label="Email" name="email" type="email" />
      <Field label="Password" name="password" type="password" minLength={8} />
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      {info && <p className="text-sm text-emerald-700">{info}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-rose-500 py-3 font-bold text-white disabled:opacity-50">
        {mode === 'signin' ? 'Sign in' : 'Sign up'}
      </button>
      <button type="button" className="w-full text-sm text-neutral-500" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        {mode === 'signin' ? 'New studio? Create an account' : 'Have an account? Sign in'}
      </button>
    </form>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input required className="mt-1 block w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700" {...props} />
    </label>
  );
}
