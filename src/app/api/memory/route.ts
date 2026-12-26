import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

const memory = z.object({ title: z.string().trim().min(2).max(200), content: z.string().trim().min(3).max(4000), expires_on: z.iso.date().nullable() });
const idOf = (request: Request) => z.uuid().parse(new URL(request.url).searchParams.get("id"));

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  const input = await parseJson(request, memory);
  await must(ctx.sys().from("ai_memories").insert({ ...input, source: ctx.staff.name, workspace_id: ctx.workspace.id }));
  return { message: "Saved" };
});

export const PATCH = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  const id = idOf(request);
  const input = await parseJson(request, memory);
  await must(ctx.sys().from("ai_memories").update(input).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  return { message: "Saved" };
});

export const DELETE = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  await must(ctx.sys().from("ai_memories").delete().eq("id", idOf(request)).eq("workspace_id", ctx.workspace.id));
  return { message: "Deleted" };
});
