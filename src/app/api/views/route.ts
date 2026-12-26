import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

export const GET = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const resource = new URL(request.url).searchParams.get("resource") ?? "";
  return must(ctx.db.from("saved_views").select("id, name, params").eq("workspace_id", ctx.workspace.id).eq("resource", resource).order("name"));
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const input = await parseJson(request, z.object({ resource: z.string().max(60), name: z.string().trim().min(1).max(60), params: z.string().max(500) }));
  return must(ctx.sys().from("saved_views").insert({ ...input, workspace_id: ctx.workspace.id }).select("id, name, params").single());
});

export const DELETE = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const id = z.uuid().parse(new URL(request.url).searchParams.get("id"));
  await must(ctx.sys().from("saved_views").delete().eq("id", id).eq("workspace_id", ctx.workspace.id));
  return { ok: true };
});
