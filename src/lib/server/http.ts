import { unstable_rethrow } from 'next/navigation';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** JSON response carrying the server clock, so kiosks can correct their own clock (see timer.computeOffset). */
export function json(data: object, status = 200) {
  return Response.json({ ...data, serverNow: Date.now() }, { status, headers: { 'cache-control': 'no-store' } });
}

/** Wraps a route handler: HttpError → its status, anything else → 500 without leaking details. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      unstable_rethrow(e); // let Next's own signals (dynamic bail-out, redirect) through
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Server error' }, 500);
    }
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === 'object') return body as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, 'Invalid JSON body');
}
