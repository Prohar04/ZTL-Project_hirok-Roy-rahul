import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { decideScreening } from "@/lib/risk/screening";
import { requireContext } from "@/lib/tenancy/context";

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("screening.decide");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, z.object({ decision: z.enum(["confirmed", "dismissed"]), reason: z.string().trim().min(5).max(1000) }));
  await decideScreening(ctx, id, input.decision === "confirmed", input.reason);
  return { message: `Match ${input.decision}` };
});
