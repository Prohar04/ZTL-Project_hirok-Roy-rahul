import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("finding.manage");
  const id = z.uuid().parse((await params).id);
  const { status } = await parseJson(request, z.object({ status: z.enum(["open", "in_progress", "done"]) }));
  await must(ctx.sys().from("remediation_actions").update({ status }).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return null;
});
