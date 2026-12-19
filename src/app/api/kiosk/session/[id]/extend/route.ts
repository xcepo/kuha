import { requireBooth, checkStaffPin } from '@/lib/server/boothAuth';
import { extendSession } from '@/lib/server/kioskSession';
import { handle, json, readJson } from '@/lib/server/http';

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const booth = await requireBooth(req);
  const { pin, minutes } = await readJson(req);
  await checkStaffPin(booth.boothId, pin);
  return json(await extendSession(booth.boothId, (await ctx.params).id, minutes));
});
