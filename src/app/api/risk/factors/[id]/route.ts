import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { reviewFactor } from "@/lib/risk/factors";
import { requireContext } from "@/lib/tenancy/context";

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("assessment.manage");
  const id = z.uuid().parse((await params).id);
  const { accept } = await parseJson(request, z.object({ accept: z.boolean() }));
  await reviewFactor(ctx, id, accept);
  return { message: accept ? "Accepted and rescored" : "Proposal rejected" };
});
