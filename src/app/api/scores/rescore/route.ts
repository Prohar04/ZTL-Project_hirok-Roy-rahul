import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rescoreVendor } from "@/lib/risk/rescore";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("assessment.manage");
  const { vendorId } = await parseJson(request, z.object({ vendorId: z.uuid() }));
  await must(ctx.sys().from("vendors").select("id").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  const result = await rescoreVendor(ctx, vendorId, "Recalculated on request");
  return { message: result.changed ? `Score is now ${result.score}` : `Score unchanged at ${result.score}` };
});
