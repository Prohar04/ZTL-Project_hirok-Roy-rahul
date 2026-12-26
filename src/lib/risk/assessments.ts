import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { inherentRisk } from "@/lib/domain/scoring";
import type { Ctx } from "@/lib/tenancy/context";
import type { TablesUpdate } from "@/types/database";

import { residualRisk } from "./pure";
import { rescoreVendor } from "./rescore";

type Start = { vendorId: string; title: string; trigger: "onboarding" | "schedule" | "renewal" | "material_change" | "monitoring_event" | "manual"; dueInDays?: number };

/** Opens an assessment and returns its id, reusing an unfinished one with the same trigger. Owned by the risk module. */
export async function startAssessment(ctx: Ctx, input: Start): Promise<string> {
  const db = ctx.sys();
  const vendor = await must(
    db.from("vendors").select("inherent_score, data_types, system_access, annual_value, single_source")
      .eq("id", input.vendorId).eq("workspace_id", ctx.workspace.id).single(),
  );
  const open = await must(db.from("assessments").select("id").eq("vendor_id", input.vendorId).eq("trigger", input.trigger).neq("status", "completed").limit(1));
  if (open[0]) return open[0].id;

  const analysts = await must(db.from("staff").select("id").eq("workspace_id", ctx.workspace.id).eq("role", "risk_analyst").eq("active", true).limit(1));
  const row = await must(
    db.from("assessments").insert({
      workspace_id: ctx.workspace.id, vendor_id: input.vendorId, title: input.title, trigger: input.trigger,
      owner_id: analysts[0]?.id ?? ctx.staff.id,
      due_date: addDays(today(ctx.workspace.timezone), input.dueInDays ?? 14),
      inherent_score: vendor.inherent_score ?? inherentRisk({
        dataTypes: vendor.data_types, systemAccess: vendor.system_access,
        annualValue: vendor.annual_value === null ? null : Number(vendor.annual_value), singleSource: vendor.single_source,
      }).score,
    }).select("id").single(),
  );
  return row.id;
}

async function openAssessment(ctx: Ctx, id: string) {
  const row = await must(ctx.sys().from("assessments").select("*").eq("id", id).eq("workspace_id", ctx.workspace.id).single());
  if (row.status === "completed") throw new ApiError(409, "completed", "This assessment is complete and can no longer change.");
  return row;
}

type Edit = { scope?: string | null; domains?: string[]; control_effectiveness?: number | null; owner_id?: string | null; due_date?: string | null };

export async function updateAssessment(ctx: Ctx, id: string, edit: Edit) {
  const current = await openAssessment(ctx, id);
  const effectiveness = edit.control_effectiveness === undefined ? current.control_effectiveness : edit.control_effectiveness;
  const update: TablesUpdate<"assessments"> = {
    ...edit,
    residual_score: effectiveness === null || current.inherent_score === null ? null : residualRisk(current.inherent_score, effectiveness),
  };
  await must(ctx.sys().from("assessments").update(update).eq("id", id));
}

export async function submitAssessment(ctx: Ctx, id: string) {
  const current = await openAssessment(ctx, id);
  if (current.control_effectiveness === null) throw new ApiError(400, "incomplete", "Record control effectiveness before submitting.");
  await must(ctx.sys().from("assessments").update({ status: "pending_review" }).eq("id", id));
}

export async function decideAssessment(ctx: Ctx, id: string, input: { decision: "accept" | "accept_with_conditions" | "reject"; rationale: string; nextReviewDate: string }) {
  const current = await openAssessment(ctx, id);
  if (current.status !== "pending_review") throw new ApiError(400, "not_submitted", "Submit the assessment for review first.");
  const drafts = await must(ctx.sys().from("findings").select("id").eq("assessment_id", id).eq("status", "draft").limit(1));
  if (drafts.length) throw new ApiError(400, "drafts_open", "Confirm or dismiss the draft findings before deciding.");
  if (input.nextReviewDate <= today(ctx.workspace.timezone)) throw new ApiError(400, "past_date", "The next review date must be in the future.");
  const db = ctx.sys({ reason: input.rationale });
  await must(db.from("assessments").update({
    status: "completed", decision: input.decision, decision_rationale: input.rationale,
    decided_by: ctx.staff.id, decided_at: new Date().toISOString(), next_review_date: input.nextReviewDate,
  }).eq("id", id));
  await must(db.from("vendors").update({ next_review_date: input.nextReviewDate }).eq("id", current.vendor_id));
  await rescoreVendor(ctx, current.vendor_id, `Assessment decided: ${input.decision.replaceAll("_", " ")}`);
}
