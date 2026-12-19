'use client';
import { useState } from 'react';

export function PinPad({ title, onSubmit, onCancel, error, children }: {
  title: string;
  onSubmit: (pin: string) => void;
  onCancel: () => void;
  error?: string | null;
  children?: React.ReactNode;
}) {
  const [pin, setPin] = useState('');
  const press = (d: string) => setPin((p) => (p.length < 6 ? p + d : p));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label={title}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-neutral-900">
        <h2 className="text-xl font-bold">{title}</h2>
        {children}
        <div className="my-4 h-12 rounded-xl bg-neutral-100 text-center text-3xl tracking-[0.5em] leading-[3rem]" aria-label="PIN entered">
          {'•'.repeat(pin.length)}
        </div>
        {error && <p className="mb-2 text-sm font-semibold text-red-600" role="alert">{error}</p>}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} className="h-14 rounded-xl bg-neutral-200 text-2xl font-semibold active:bg-neutral-300" onClick={() => press(d)}>{d}</button>
          ))}
          <button className="h-14 rounded-xl bg-neutral-200 text-lg" onClick={() => setPin('')}>Clear</button>
          <button className="h-14 rounded-xl bg-neutral-200 text-2xl font-semibold" onClick={() => press('0')}>0</button>
          <button className="h-14 rounded-xl bg-emerald-600 text-lg font-bold text-white disabled:opacity-40" disabled={pin.length < 4} onClick={() => onSubmit(pin)}>OK</button>
        </div>
        <button className="mt-4 w-full py-2 text-neutral-500" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
