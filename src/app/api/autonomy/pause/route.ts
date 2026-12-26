import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

/** The emergency stop. Anyone who may configure AI can use it. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("ai.configure");
  const { paused } = await parseJson(request, z.object({ paused: z.boolean() }));
  await must(ctx.sys().from("workspaces").update({ ai_paused: paused }).eq("id", ctx.workspace.id).select("id").single());
  return { message: paused ? "AI paused" : "AI resumed", reload: true };
});
