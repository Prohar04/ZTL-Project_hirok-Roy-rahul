import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { ruleSchema } from "@/lib/monitoring/rules";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("automation.manage");
  const rule = await parseJson(request, ruleSchema);
  await must(ctx.sys().from("automation_rules").insert({ ...rule, workspace_id: ctx.workspace.id }));
  return null;
});
