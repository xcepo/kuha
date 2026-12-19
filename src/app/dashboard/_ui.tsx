'use client';
import { useActionState, useState, useTransition } from 'react';
import type { ActionResult } from './actions';

export function ActionForm({ action, children, submit, className = '' }: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submit: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={`flex flex-wrap items-end gap-3 ${className}`}>
      {children}
      <button disabled={pending} className="rounded-lg bg-rose-500 px-4 py-2 font-semibold text-white disabled:opacity-50">{submit}</button>
      <Result r={state} />
    </form>
  );
}

export function ActionButton({ action, label, confirm }: { action: () => Promise<ActionResult>; label: string; confirm?: string }) {
  const [r, setR] = useState<ActionResult>({});
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        disabled={pending}
        className="rounded-lg border border-neutral-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-neutral-700"
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => setR(await action()));
        }}
      >
        {label}
      </button>
      <Result r={r} />
    </span>
  );
}

function Result({ r }: { r: ActionResult }) {
  if (r.error) return <p className="w-full text-sm text-red-600" role="alert">{r.error}</p>;
  if (r.ok) return <p className="w-full text-sm font-semibold text-emerald-700" role="status">{r.ok}</p>;
  return null;
}

export function Input({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="text-sm font-medium">
      {label}
      <input className="mt-1 block rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700" {...props} />
    </label>
  );
}
