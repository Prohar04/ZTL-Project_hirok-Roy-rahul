import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requestOverride } from "@/lib/risk/factors";
import { requireContext } from "@/lib/tenancy/context";

const body = z.object({ vendorId: z.uuid(), score: z.number().int().min(0).max(100), reason: z.string().trim().min(10).max(1000), expiresAt: z.iso.date() });

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("score.override");
  await requestOverride(ctx, await parseJson(request, body));
  return { message: "Override sent for approval. The score changes only once someone else approves it." };
});
