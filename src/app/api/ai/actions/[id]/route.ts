import { z } from "zod";

import { decideAction } from "@/lib/ai/actions";
import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 60;

export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("ai.use");
  const id = z.uuid().parse((await params).id);
  const { decision } = await parseJson(request, z.object({ decision: z.enum(["approve", "reject", "retry", "undo"]) }));
  return { message: await decideAction(ctx, id, decision) };
});
