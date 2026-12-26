import { z } from "zod";

import { indexDocument } from "@/lib/ai/knowledge";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { rateLimit, requireContext, type Ctx } from "@/lib/tenancy/context";

export const maxDuration = 60;

const document = z.object({
  title: z.string().trim().min(2).max(200),
  kind: z.enum(["policy", "risk_appetite", "playbook", "decision", "document"]),
  content: z.string().trim().min(10).max(50_000),
  retention_until: z.iso.date().nullable(),
});
const idOf = (request: Request) => z.uuid().parse(new URL(request.url).searchParams.get("id"));
const limit = (ctx: Ctx) => rateLimit(ctx.sys(), `knowledge:${ctx.userId}`, 60, 3600);

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  const input = await parseJson(request, document);
  await limit(ctx);
  const row = await must(ctx.sys().from("knowledge_documents").insert({ ...input, workspace_id: ctx.workspace.id }).select("id").single());
  await indexDocument(ctx, row.id, input.content);
  return { message: "Saved" };
});

export const PATCH = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  const id = idOf(request);
  const input = await parseJson(request, document);
  await limit(ctx);
  await must(ctx.sys().from("knowledge_documents").update(input).eq("id", id).eq("workspace_id", ctx.workspace.id).select("id").single());
  await indexDocument(ctx, id, input.content);
  return { message: "Saved" };
});

/** `?id=` deletes one document; `?expired=1` deletes every document and note past its retention date. */
export const DELETE = apiHandler(async (request: Request) => {
  const ctx = await requireContext("knowledge.manage");
  const db = ctx.sys();
  if (new URL(request.url).searchParams.get("expired")) {
    const now = today(ctx.workspace.timezone);
    await must(db.from("knowledge_documents").delete().eq("workspace_id", ctx.workspace.id).lt("retention_until", now));
    await must(db.from("ai_memories").delete().eq("workspace_id", ctx.workspace.id).lt("expires_on", now));
    return { message: "Expired items deleted" };
  }
  await must(db.from("knowledge_documents").delete().eq("id", idOf(request)).eq("workspace_id", ctx.workspace.id));
  return { message: "Deleted" };
});
