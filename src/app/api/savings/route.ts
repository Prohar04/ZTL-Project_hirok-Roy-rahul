import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { savingsInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, savingsInput);
  await must(ctx.sys().from("vendors").select("id").eq("id", input.vendorId).eq("workspace_id", ctx.workspace.id).single());
  await must(ctx.sys().from("savings_records").insert({
    workspace_id: ctx.workspace.id, vendor_id: input.vendorId, title: input.title, baseline: input.baseline,
    achieved: input.achieved, method: input.method, recorded_on: input.recordedOn,
  }));
  return null;
});
