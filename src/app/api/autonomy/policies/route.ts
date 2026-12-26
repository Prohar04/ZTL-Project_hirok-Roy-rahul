import { z } from "zod";

import { actionCategories, agents, tiers } from "@/lib/ai/autonomy";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

const policy = z.object({
  agent: z.enum(["any", ...agents]),
  vendor_tier: z.enum(["any", ...tiers]),
  action_category: z.enum(actionCategories),
  level: z.coerce.number().int().min(1).max(4),
  confidence_threshold: z.number().min(0).max(1).nullable(),
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("ai.configure");
  const input = await parseJson(request, policy);
  await must(
    ctx.sys().from("ai_policies").upsert(
      { ...input, confidence_threshold: input.confidence_threshold ?? 0.7, workspace_id: ctx.workspace.id },
      { onConflict: "workspace_id,agent,vendor_tier,action_category" },
    ),
  );
  return { message: "Policy saved" };
});

export const DELETE = apiHandler(async (request: Request) => {
  const ctx = await requireContext("ai.configure");
  const id = z.uuid().parse(new URL(request.url).searchParams.get("id"));
  await must(ctx.sys().from("ai_policies").delete().eq("id", id).eq("workspace_id", ctx.workspace.id));
  return { message: "Policy removed" };
});
