import { requireBooth } from '@/lib/server/boothAuth';
import { getBoothSession } from '@/lib/server/kioskSession';
import { handle, json } from '@/lib/server/http';

/** Used to resume after a kiosk reload. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const booth = await requireBooth(req);
  return json(await getBoothSession(booth.boothId, (await ctx.params).id));
});
