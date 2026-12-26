import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

import { playbookSchema } from "./schema";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("contract.manage");
  const input = await parseJson(request, playbookSchema.extend({ clause_type: z.string().trim().regex(/^[a-z][a-z0-9_]{1,40}$/, "Use lowercase letters and underscores for the clause key.") }));
  await must(ctx.sys().from("clause_playbooks").insert({ ...input, workspace_id: ctx.workspace.id }));
  return null;
});
