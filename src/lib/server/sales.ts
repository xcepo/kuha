const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });

/** YYYY-MM-DD as the studio sees it (Philippine time). */
export function manilaDate(d: Date): string {
  return fmt.format(d);
}

/** Manila midnight-to-midnight range in UTC ISO, for querying one day's sessions. */
export function manilaDayRange(date: string): { from: string; to: string } {
  const from = new Date(`${date}T00:00:00+08:00`);
  return { from: from.toISOString(), to: new Date(from.getTime() + 86_400_000).toISOString() };
}

export function dailySales(sessions: { started_at: string; price_php: number }[]): { date: string; count: number; totalPhp: number }[] {
  const byDay = new Map<string, { date: string; count: number; totalPhp: number }>();
  for (const s of sessions) {
    const date = manilaDate(new Date(s.started_at));
    const d = byDay.get(date) ?? { date, count: 0, totalPhp: 0 };
    d.count++;
    d.totalPhp += s.price_php;
    byDay.set(date, d);
  }
  return [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date));
}
