import "server-only";

import { z } from "zod";

import { generateStructured, untrusted } from "@/lib/ai/provider";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";
import type { Json } from "@/types/database";

import { loadAssignment } from "./data";
import { answerFlags, isVisible, rulesSuggestions, validateSuggestions, type Citation } from "./logic";

const schema = z.object({
  answers: z.array(z.object({ questionKey: z.string(), value: z.string(), page: z.number().int(), quote: z.string(), confidence: z.number() })),
});

const open = ["sent", "in_progress", "submitted", "clarification"];

type Document = { id: string; title: string; pages: Json };

/** Stores flags on existing answers so other views can read them. */
export async function refreshFlags(ctx: Ctx, assignmentId: string) {
  const db = ctx.sys({ actor: "system" });
  const { questions, answers, evidence } = await loadAssignment(db, ctx.workspace.id, assignmentId);
  const values = Object.fromEntries(questions.map((q) => [q.key, answers.find((a) => a.question_id === q.id)?.value]));
  const asOf = today(ctx.workspace.timezone);
  for (const answer of answers) {
    const question = questions.find((q) => q.id === answer.question_id);
    if (!question) continue;
    const flags = isVisible(question, values) ? answerFlags(question, answer, evidence, asOf) : [];
    if (JSON.stringify(flags) === JSON.stringify(answer.flags)) continue;
    await must(db.from("answers").update({ flags }).eq("workspace_id", ctx.workspace.id).eq("id", answer.id));
  }
}

/** Proposes answers from one document. Proposals stay unconfirmed; the vendor's own answer is never touched. */
async function suggest(ctx: Ctx, assignmentId: string, document: Document): Promise<number> {
  const db = ctx.sys({ actor: "ai" });
  const pages = (document.pages as string[]) ?? [];
  if (!pages.length) return 0;
  const { questions, answers } = await loadAssignment(db, ctx.workspace.id, assignmentId);
  const byQuestion = new Map(answers.map((a) => [a.question_id, a]));
  const candidates = questions.filter((q) => !["confirmed", "rejected"].includes(byQuestion.get(q.id)?.ai_status ?? "none"));
  if (!candidates.length) return 0;

  const { data, provider } = await generateStructured(ctx, {
    agent: "assessment",
    kind: "questionnaire_prefill",
    schema,
    system:
      "Propose answers to the questionnaire using only the document. For each question the document answers, give its key, the value " +
      "(yes or no for yes_no questions, one listed option for choice, YYYY-MM-DD for date), the page number, the exact sentence copied " +
      "from that page as the quote, and your confidence from 0 to 1. Leave out questions the document does not answer.",
    prompt: [
      "Questions:",
      JSON.stringify(candidates.map((q) => ({ key: q.key, type: q.type, options: q.options, text: q.text }))),
      "Document:",
      ...pages.map((text, index) => untrusted(`${document.title}, page ${index + 1}`, text)),
    ].join("\n"),
    rules: () => ({ answers: rulesSuggestions(candidates, pages) }),
    input: { assignment_id: assignmentId, document_id: document.id },
  });

  const rows = validateSuggestions(candidates, pages, data.answers).flatMap((suggestion) => {
    const question = candidates.find((q) => q.key === suggestion.questionKey)!;
    const current = byQuestion.get(question.id);
    if (current?.ai_status === "unconfirmed" && Number(current.ai_confidence) >= suggestion.confidence) return [];
    const citation: Citation & { method: string } = {
      documentId: document.id, documentTitle: document.title, page: suggestion.page, quote: suggestion.quote, method: provider,
    };
    return [{
      workspace_id: ctx.workspace.id, assignment_id: assignmentId, question_id: question.id,
      ai_value: suggestion.value, ai_confidence: suggestion.confidence, ai_citation: citation, ai_status: "unconfirmed",
    }];
  });
  // Only the ai_* columns are sent, so an existing `value` survives the upsert.
  if (rows.length) await must(db.from("answers").upsert(rows, { onConflict: "assignment_id,question_id" }));
  return rows.length;
}

/** Reuses the vendor's readable evidence for one assignment. Returns the number of proposals. */
export async function prefillAssignment(ctx: Ctx, assignmentId: string): Promise<number> {
  const db = ctx.sys();
  const assignment = await must(
    db.from("questionnaire_assignments").select("vendor_id, status").eq("workspace_id", ctx.workspace.id).eq("id", assignmentId).single(),
  );
  if (!open.includes(assignment.status)) return 0;
  // shortcut: the five newest documents, one model call each; rank by evidence type if libraries grow.
  const documents = await must(
    db.from("evidence_documents").select("id, title, pages").eq("workspace_id", ctx.workspace.id).eq("vendor_id", assignment.vendor_id)
      .eq("processing_status", "ready").neq("status", "rejected").order("created_at", { ascending: false }).limit(5),
  );
  let proposed = 0;
  for (const document of documents) proposed += await suggest(ctx, assignmentId, document);
  await refreshFlags(ctx, assignmentId);
  return proposed;
}

/** Called once an evidence document's pages are stored. A prefill failure never fails the document. */
export async function afterEvidenceParsed(ctx: Ctx, documentId: string): Promise<void> {
  try {
    const db = ctx.sys();
    const document = await must(
      db.from("evidence_documents").select("id, title, pages, vendor_id, status").eq("workspace_id", ctx.workspace.id).eq("id", documentId).single(),
    );
    if (document.status === "rejected") return;
    const assignments = await must(
      db.from("questionnaire_assignments").select("id").eq("workspace_id", ctx.workspace.id).eq("vendor_id", document.vendor_id).in("status", open),
    );
    for (const assignment of assignments) {
      await suggest(ctx, assignment.id, document);
      await refreshFlags(ctx, assignment.id);
    }
  } catch (error) {
    console.error("Questionnaire prefill failed:", error instanceof Error ? error.message : error);
  }
}
