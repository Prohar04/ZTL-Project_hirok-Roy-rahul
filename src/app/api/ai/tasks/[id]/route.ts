import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

/** Records a reviewer's verdict on one AI result. */
export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("ai.use");
  const id = z.uuid().parse((await params).id);
  const { verdict } = await parseJson(request, z.object({ verdict: z.enum(["correct", "needs_work", "incorrect"]) }));
  await must(ctx.sys().from("ai_tasks").update({ review_verdict: verdict, reviewer_id: ctx.staff.id }).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return { message: "Review recorded" };
});
