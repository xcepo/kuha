import 'server-only';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';

export type StudioContext = {
  db: Awaited<ReturnType<typeof createServerClient>>;
  studioId: string;
  studioName: string;
  role: 'owner' | 'staff';
  isDemo: boolean;
};

/** The signed-in user's studio. All queries through `db` are limited to it by RLS. */
export async function getStudio(): Promise<StudioContext> {
  const db = await createServerClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect('/login');
  const { data } = await db
    .from('members')
    .select('role, studios(id, name, is_demo)')
    .eq('user_id', auth.user.id)
    .limit(1)
    .maybeSingle<{ role: 'owner' | 'staff'; studios: { id: string; name: string; is_demo: boolean } }>();
  if (!data) redirect('/login');
  return { db, studioId: data.studios.id, studioName: data.studios.name, role: data.role, isDemo: data.studios.is_demo };
}

/** For writes: the demo studio is read-only and staff can't change settings. */
export async function requireOwner(): Promise<StudioContext> {
  const ctx = await getStudio();
  if (ctx.isDemo) throw new Error('The demo is read-only. Sign up to create your own studio.');
  if (ctx.role !== 'owner') throw new Error('Only the studio owner can change this.');
  return ctx;
}
