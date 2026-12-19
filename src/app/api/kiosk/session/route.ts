import { requireBooth, checkStaffPin } from '@/lib/server/boothAuth';
import { startSession } from '@/lib/server/kioskSession';
import { handle, json, readJson } from '@/lib/server/http';

export const POST = handle(async (req: Request) => {
  const booth = await requireBooth(req);
  const { pin, packageId } = await readJson(req);
  await checkStaffPin(booth.boothId, pin);
  return json(await startSession(booth, packageId));
});
