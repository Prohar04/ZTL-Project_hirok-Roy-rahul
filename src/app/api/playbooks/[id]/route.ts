import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

import { playbookSchema } from "../schema";

type Params = { params: Promise<{ id: string }> };

export const PATCH = apiHandler(async (request: Request, { params }: Params) => {
  const ctx = await requireContext("contract.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, playbookSchema);
  await must(ctx.sys().from("clause_playbooks").update(input).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return null;
});

export const DELETE = apiHandler(async (_request: Request, { params }: Params) => {
  const ctx = await requireContext("contract.manage");
  const id = z.uuid().parse((await params).id);
  await must(ctx.sys().from("clause_playbooks").delete().eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return null;
});
