import "server-only";

import { requireAdapter } from "@/lib/adapters";
import { after } from "next/server";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";

import { loadAssignment } from "./data";
import { prefillAssignment, refreshFlags } from "./prefill";

/** Assigns the latest published version (by template id, else the security template). Returns the assignment id. */
export async function assignQuestionnaire(ctx: Ctx, input: { vendorId: string; templateId?: string; assessmentId?: string; dueInDays?: number }): Promise<string> {
  const db = ctx.sys();
  const ws = ctx.workspace.id;
  await must(db.from("vendors").select("id").eq("workspace_id", ws).eq("id", input.vendorId).single());

  let query = db.from("questionnaire_versions").select("id, template:questionnaire_templates(name, domain)")
    .eq("workspace_id", ws).eq("status", "published").order("version", { ascending: false });
  if (input.templateId) query = query.eq("template_id", input.templateId);
  const versions = await must(query);
  const version = versions.find((v) => v.template?.domain === "security") ?? versions[0];
  if (!version) throw new ApiError(400, "no_published_version", "Publish a questionnaire template first.");

  // Assigning twice returns the questionnaire that is already open.
  const existing = await must(db.from("questionnaire_assignments").select("id").eq("workspace_id", ws)
    .eq("vendor_id", input.vendorId).eq("version_id", version.id).neq("status", "accepted").limit(1));
  if (existing[0]) return existing[0].id;

  const assignment = await must(db.from("questionnaire_assignments").insert({
    workspace_id: ws, vendor_id: input.vendorId, version_id: version.id, assessment_id: input.assessmentId,
    title: version.template?.name ?? "Questionnaire", assigned_by: ctx.staff.id,
    due_date: addDays(today(ctx.workspace.timezone), input.dueInDays ?? 14),
  }).select("id").single());

  // Evidence already on file is reused to propose answers.
  after(() => prefillAssignment(ctx, assignment.id).catch((error) => console.error("Prefill on assignment failed:", error)));
  return assignment.id;
}

/** Records a clearly simulated reminder email. Idempotent per assignment per day. */
export async function sendReminder(ctx: Ctx, assignmentId: string): Promise<{ sent: boolean; message: string }> {
  await requireAdapter(ctx, "notification");
  const db = ctx.sys();
  const { assignment } = await loadAssignment(db, ctx.workspace.id, assignmentId);
  if (["submitted", "accepted"].includes(assignment.status)) return { sent: false, message: "The vendor has already submitted this questionnaire." };

  const { error } = await db.from("notification_events").insert({
    workspace_id: ctx.workspace.id, recipient_id: ctx.staff.id, delivery: "simulated_email",
    title: `Simulated reminder to ${assignment.vendor?.name}: ${assignment.title}`,
    body: assignment.due_date ? `Due ${assignment.due_date}. No email was sent.` : "No email was sent.",
    link: `/app/questionnaires/${assignment.id}`,
    dedupe_key: `reminder:${assignment.id}:${today(ctx.workspace.timezone)}`,
  });
  if (error?.code === "23505") return { sent: false, message: "A reminder was already recorded today." };
  if (error) throw new Error(`Reminder failed: ${error.message}`);

  await must(db.from("questionnaire_assignments").update({ reminder_count: assignment.reminder_count + 1, last_reminded_at: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id).eq("id", assignment.id));
  return { sent: true, message: "Reminder recorded (simulated — no email was sent)." };
}

export async function addComment(ctx: Ctx, assignmentId: string, input: { body: string; questionId?: string | null; clarification?: boolean }) {
  const db = ctx.sys(input.clarification ? { reason: "Clarification requested" } : {});
  const { assignment, questions } = await loadAssignment(db, ctx.workspace.id, assignmentId);
  if (input.questionId && !questions.some((q) => q.id === input.questionId)) throw new ApiError(404, "not_found", "Question not found.");
  if (input.clarification && assignment.status === "accepted") {
    throw new ApiError(400, "accepted", "This questionnaire is already accepted.");
  }
  await must(db.from("comments").insert({
    workspace_id: ctx.workspace.id, assignment_id: assignmentId, question_id: input.questionId ?? null,
    author_kind: "staff", author_name: ctx.staff.name, body: input.body, is_clarification: Boolean(input.clarification),
  }));
  // Clarification reopens the questionnaire for the vendor to edit and resubmit.
  if (input.clarification) {
    await must(db.from("questionnaire_assignments").update({ status: "clarification" }).eq("workspace_id", ctx.workspace.id).eq("id", assignmentId));
  }
}

export async function acceptAssignment(ctx: Ctx, assignmentId: string) {
  const db = ctx.sys();
  const rows = await must(db.from("questionnaire_assignments")
    .update({ status: "accepted", accepted_at: new Date().toISOString(), accepted_by: ctx.staff.id })
    .eq("workspace_id", ctx.workspace.id).eq("id", assignmentId).eq("status", "submitted").select("id"));
  if (!rows.length) throw new ApiError(409, "not_submitted", "Only a submitted questionnaire can be accepted.");
  await must(db.from("tasks").update({ status: "done" }).eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `review:${assignmentId}`));
}

export async function setDueDate(ctx: Ctx, assignmentId: string, dueDate: string) {
  await must(ctx.sys().from("questionnaire_assignments").update({ due_date: dueDate })
    .eq("workspace_id", ctx.workspace.id).eq("id", assignmentId).select("id").single());
}

/** A person's decision on a proposed answer. Accepting fills an empty answer, which the vendor can see. */
export async function reviewSuggestion(ctx: Ctx, assignmentId: string, questionId: string, accept: boolean) {
  const db = ctx.sys();
  const { assignment, answers } = await loadAssignment(db, ctx.workspace.id, assignmentId);
  if (assignment.status === "accepted") throw new ApiError(400, "accepted", "This questionnaire is already accepted.");
  const answer = answers.find((a) => a.question_id === questionId);
  if (answer?.ai_status !== "unconfirmed") throw new ApiError(409, "no_suggestion", "There is no open suggestion for this question.");
  await must(db.from("answers").update({ ai_status: accept ? "confirmed" : "rejected", value: accept ? answer.value || answer.ai_value : answer.value })
    .eq("workspace_id", ctx.workspace.id).eq("id", answer.id));
  await refreshFlags(ctx, assignmentId);
}
