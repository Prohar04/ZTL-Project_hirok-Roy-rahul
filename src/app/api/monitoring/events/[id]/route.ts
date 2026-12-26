import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { replayEvent, resolveMatch } from "@/lib/monitoring/pipeline";
import { requireContext } from "@/lib/tenancy/context";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("replay") }),
  z.object({ action: z.literal("confirm"), vendorId: z.uuid() }),
  z.object({ action: z.literal("dismiss") }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("monitoring.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "replay") return replayEvent(ctx, id);
  return resolveMatch(ctx, id, input.action === "confirm" ? input.vendorId : null);
});
