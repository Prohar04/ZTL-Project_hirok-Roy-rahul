import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { ruleSchema } from "@/lib/monitoring/rules";
import { requireContext } from "@/lib/tenancy/context";

type Params = { params: Promise<{ id: string }> };

async function target(params: Params["params"]) {
  const ctx = await requireContext("automation.manage");
  return { ctx, id: z.uuid().parse((await params).id) };
}

export const PATCH = apiHandler(async (request: Request, { params }: Params) => {
  const { ctx, id } = await target(params);
  const change = await parseJson(request, z.union([z.strictObject({ enabled: z.boolean() }), ruleSchema]));
  await must(ctx.sys().from("automation_rules").update(change).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return null;
});

export const DELETE = apiHandler(async (_request: Request, { params }: Params) => {
  const { ctx, id } = await target(params);
  await must(ctx.sys().from("automation_rules").delete().eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return { message: "Rule deleted" };
});
