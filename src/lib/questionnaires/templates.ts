import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";

export const questionTypes = ["yes_no", "text", "choice", "number", "date"] as const;

const optional = z.string().trim().max(300).nullish().transform((v) => v || null);

export const questionInput = z.object({
  section: z.string().trim().min(1).max(80),
  text: z.string().trim().min(5).max(600),
  type: z.enum(questionTypes),
  options: z.string().max(600).nullish(),
  weight: z.number().int().min(1).max(10).nullish(),
  required: z.boolean(),
  conditionKey: optional,
  conditionEquals: optional,
  evidenceType: optional,
  framework: optional,
  controlRef: optional,
});
export type QuestionInput = z.infer<typeof questionInput>;

function questionRow(input: QuestionInput) {
  const options = (input.options ?? "").split(/[,\n]/).map((o) => o.trim()).filter(Boolean);
  if (input.type === "choice" && options.length < 2) throw new ApiError(400, "options", "A choice question needs at least two options, separated by commas.");
  if (Boolean(input.conditionKey) !== Boolean(input.conditionEquals)) {
    throw new ApiError(400, "condition", "A condition needs both the question key and the answer that shows this question.");
  }
  return {
    section: input.section, text: input.text, type: input.type, options: input.type === "choice" ? options : [],
    weight: input.weight ?? 1, required: input.required, evidence_type: input.evidenceType,
    condition: input.conditionKey ? { key: input.conditionKey, equals: input.conditionEquals! } : null,
  };
}

export async function createTemplate(ctx: Ctx, input: { name: string; domain: string; description: string | null }) {
  const db = ctx.sys();
  const template = await must(db.from("questionnaire_templates").insert({ ...input, workspace_id: ctx.workspace.id }).select("id").single());
  await must(db.from("questionnaire_versions").insert({ workspace_id: ctx.workspace.id, template_id: template.id, version: 1 }));
  return template.id;
}

/** Opens the next draft, copied from the newest version. An existing draft is reused. */
export async function newVersion(ctx: Ctx, templateId: string) {
  const db = ctx.sys();
  const ws = ctx.workspace.id;
  const versions = await must(db.from("questionnaire_versions").select("id, version, status").eq("workspace_id", ws).eq("template_id", templateId).order("version", { ascending: false }));
  const latest = versions[0];
  if (latest?.status === "draft") return latest.id;
  const source = latest
    ? await must(db.from("questions").select("*, mappings:control_mappings(framework, control_ref)").eq("workspace_id", ws).eq("version_id", latest.id).order("position"))
    : [];
  const draft = await must(db.from("questionnaire_versions").insert({ workspace_id: ws, template_id: templateId, version: (latest?.version ?? 0) + 1 }).select("id").single());
  if (!source.length) return draft.id;
  const copies = await must(db.from("questions").insert(source.map((q) => ({
    workspace_id: ws, version_id: draft.id, key: q.key, section: q.section, position: q.position, text: q.text, type: q.type,
    options: q.options, weight: q.weight, required: q.required, condition: q.condition, evidence_type: q.evidence_type,
  }))).select("id, key"));
  const mappings = source.flatMap((q) => q.mappings.map((m) => ({ workspace_id: ws, question_id: copies.find((c) => c.key === q.key)!.id, ...m })));
  if (mappings.length) await must(db.from("control_mappings").insert(mappings));
  return draft.id;
}

/** The database also refuses edits to published versions; this gives the message before it gets there. */
async function draftQuestions(ctx: Ctx, versionId: string) {
  const db = ctx.sys();
  const version = await must(db.from("questionnaire_versions").select("id, status, template_id").eq("workspace_id", ctx.workspace.id).eq("id", versionId).single());
  if (version.status !== "draft") throw new ApiError(409, "published", "Published versions cannot change. Create a new version.");
  const questions = await must(db.from("questions").select("id, key, position, condition").eq("workspace_id", ctx.workspace.id).eq("version_id", versionId).order("position"));
  return { db, version, questions };
}

async function setMapping(ctx: Ctx, questionId: string, input: QuestionInput) {
  const db = ctx.sys();
  await must(db.from("control_mappings").delete().eq("workspace_id", ctx.workspace.id).eq("question_id", questionId));
  if (input.framework && input.controlRef) {
    await must(db.from("control_mappings").insert({ workspace_id: ctx.workspace.id, question_id: questionId, framework: input.framework, control_ref: input.controlRef }));
  }
}

export async function addQuestion(ctx: Ctx, versionId: string, input: QuestionInput) {
  const row = questionRow(input);
  const { db, questions } = await draftQuestions(ctx, versionId);
  const slug = input.text.toLowerCase().match(/[a-z0-9]+/g)?.slice(0, 5).join("_") || "question";
  let key = slug;
  for (let n = 2; questions.some((q) => q.key === key); n++) key = `${slug}_${n}`;
  const question = await must(db.from("questions").insert({
    ...row, key, workspace_id: ctx.workspace.id, version_id: versionId, position: (questions.at(-1)?.position ?? 0) + 1,
  }).select("id").single());
  await setMapping(ctx, question.id, input);
}

export async function updateQuestion(ctx: Ctx, questionId: string, input: QuestionInput) {
  const db = ctx.sys();
  const question = await must(db.from("questions").select("version_id, key").eq("workspace_id", ctx.workspace.id).eq("id", questionId).single());
  if (input.conditionKey === question.key) throw new ApiError(400, "condition", "A question cannot depend on itself.");
  await draftQuestions(ctx, question.version_id);
  await must(db.from("questions").update(questionRow(input)).eq("workspace_id", ctx.workspace.id).eq("id", questionId));
  await setMapping(ctx, questionId, input);
}

export async function deleteQuestion(ctx: Ctx, questionId: string) {
  const db = ctx.sys();
  const question = await must(db.from("questions").select("version_id").eq("workspace_id", ctx.workspace.id).eq("id", questionId).single());
  await draftQuestions(ctx, question.version_id);
  await must(db.from("questions").delete().eq("workspace_id", ctx.workspace.id).eq("id", questionId));
}

export async function publishVersion(ctx: Ctx, versionId: string) {
  const { db, questions } = await draftQuestions(ctx, versionId);
  if (!questions.length) throw new ApiError(400, "empty", "Add at least one question before publishing.");
  const keys = new Set(questions.map((q) => q.key));
  const broken = questions.find((q) => q.condition && !keys.has((q.condition as { key: string }).key));
  if (broken) throw new ApiError(400, "condition", `The condition on “${broken.key}” points to a question that does not exist.`);
  await must(db.from("questionnaire_versions").update({ status: "published", published_at: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id).eq("id", versionId));
}
