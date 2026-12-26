import "server-only";

import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";

import { anyWord, chunkText } from "./chunk";
import { embed } from "./provider";

/** Re-chunks and re-embeds one document. Without a model, or while AI is paused, text search still works. */
export async function indexDocument(ctx: Ctx, documentId: string, content: string) {
  const db = ctx.sys();
  await must(db.from("knowledge_chunks").delete().eq("document_id", documentId).eq("workspace_id", ctx.workspace.id));
  const chunks = chunkText(content).slice(0, 100);
  if (!chunks.length) return;
  const vectors = ctx.workspace.ai_paused ? null : await embed(ctx, chunks);
  await must(
    db.from("knowledge_chunks").insert(
      chunks.map((chunk, position) => ({
        workspace_id: ctx.workspace.id,
        document_id: documentId,
        position,
        content: chunk,
        embedding: vectors ? JSON.stringify(vectors[position]) : null,
      })),
    ),
  );
}

export type Passage = { id: string; title: string; kind: "document" | "memory"; text: string };

/**
 * Semantic matches merged with word matches, read as the acting staff member and limited to this
 * workspace. Expired documents and memories are never returned.
 */
export async function searchKnowledge(ctx: Ctx, question: string, limit = 5): Promise<Passage[]> {
  const words = anyWord(question);
  if (!words) return [];
  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const vectors = ctx.workspace.ai_paused ? null : await embed(ctx, [question.slice(0, 2000)]);

  const [semantic, documents, memories] = await Promise.all([
    vectors
      ? must(ctx.db.rpc("match_knowledge", { p_workspace: ws, p_embedding: JSON.stringify(vectors[0]), p_limit: limit }))
      : Promise.resolve([]),
    must(
      ctx.db
        .from("knowledge_documents")
        .select("id, title, content, retention_until")
        .eq("workspace_id", ws)
        .textSearch("content", words, { type: "websearch", config: "english" })
        .limit(limit),
    ),
    must(
      ctx.db
        .from("ai_memories")
        .select("id, title, content, expires_on")
        .eq("workspace_id", ws)
        .textSearch("content", words, { type: "websearch", config: "english" })
        .limit(limit),
    ),
  ]);
  const kept = semantic.filter((m) => m.similarity > 0.45);
  const expired = kept.length
    ? new Set(
        (await must(ctx.db.from("knowledge_documents").select("id").eq("workspace_id", ws).lt("retention_until", now))).map((d) => d.id),
      )
    : new Set<string>();

  const passages: Passage[] = [
    ...kept.filter((m) => !expired.has(m.document_id)).map((m) => ({ id: m.document_id, title: m.title, kind: "document" as const, text: m.content })),
    ...documents
      .filter((d) => !d.retention_until || d.retention_until >= now)
      .map((d) => ({ id: d.id, title: d.title, kind: "document" as const, text: d.content })),
    ...memories
      .filter((m) => !m.expires_on || m.expires_on >= now)
      .map((m) => ({ id: m.id, title: m.title, kind: "memory" as const, text: m.content })),
  ];
  return passages.filter((p, index) => passages.findIndex((other) => other.id === p.id) === index).slice(0, limit);
}
