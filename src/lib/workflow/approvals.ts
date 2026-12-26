import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { rescoreVendor } from "@/lib/risk/rescore";
import type { Ctx } from "@/lib/tenancy/context";
import type { Json } from "@/types/database";

import { notify, runAutomations } from "./events";

export type Subject = "vendor_onboarding" | "risk_exception" | "purchase_order" | "renewal_decision" | "outbound_draft" | "score_override";
type Step = { role: string; group: number; due_days: number; label: string };

type OpenApproval = {
  subject: Subject; subjectId: string; title: string; vendorId?: string | null;
  tier?: string | null; amount?: number | null; sensitive?: boolean;
};

/** Picks the most specific active policy and starts its chain. The requester is the acting staff member. */
export async function openApproval(ctx: Ctx, request: OpenApproval) {
  const db = ctx.sys();
  const policies = await must(db.from("approval_policies").select("*").eq("workspace_id", ctx.workspace.id).eq("subject_type", request.subject).eq("active", true));
  const matching = policies
    .filter((p) => !p.tiers.length || (request.tier && p.tiers.includes(request.tier)))
    .filter((p) => p.min_amount === null || (request.amount ?? 0) >= Number(p.min_amount))
    .filter((p) => !p.sensitive_data_only || request.sensitive)
    .sort((a, b) => Number(b.min_amount ?? 0) - Number(a.min_amount ?? 0) || b.tiers.length - a.tiers.length || Number(b.sensitive_data_only) - Number(a.sensitive_data_only));
  const policy = matching[0];
  const steps: Step[] = (policy?.steps as Step[] | undefined) ?? [{ role: "approver", group: 1, due_days: 5, label: "Approval" }];
  const first = Math.min(...steps.map((s) => s.group));

  // One transaction: a request can never exist without its steps.
  const id = await must(db.rpc("open_approval", {
    p_request: {
      workspace_id: ctx.workspace.id, subject_type: request.subject, subject_id: request.subjectId, vendor_id: request.vendorId ?? null,
      title: request.title, requested_by: ctx.staff.id, amount: request.amount ?? null,
      policy_snapshot: (policy ?? { name: "Default single approver", steps }) as unknown as NonNullable<Json>,
    } as NonNullable<Json>,
    p_steps: steps.map((s) => ({
      group_no: s.group, role: s.role, label: s.label, status: s.group === first ? "pending" : "waiting",
      due_date: addDays(today(ctx.workspace.timezone), s.due_days),
    })),
  }));
  for (const step of steps.filter((s) => s.group === first)) {
    await notify(ctx, { title: `Approval needed: ${request.title}`, role: step.role, link: "/app/tasks", dedupeKey: `approval:${id}:${step.role}`, email: true });
  }
  return id;
}

/** Records one person's decision, enforcing role and segregation of duties, then applies the outcome. */
export async function decideApproval(ctx: Ctx, stepId: string, approve: boolean, comment: string, conditions: string) {
  const db = ctx.sys({ reason: comment });
  const step = await must(db.from("approval_steps").select("*, request:approval_requests!inner(*)").eq("id", stepId).eq("workspace_id", ctx.workspace.id).single());
  const request = step.request;
  if (request.requested_by === ctx.staff.id) {
    throw new ApiError(403, "segregation_of_duties", "You raised this request, so someone else must decide it. Switch to another staff member.");
  }
  if (step.delegated_to ? step.delegated_to !== ctx.staff.id : step.role !== ctx.role) {
    throw new ApiError(403, "wrong_role", `This step is waiting for ${step.role.replace("_", " ")}. Switch to a staff member with that role.`);
  }
  const status = await must(db.rpc("decide_approval_step", { p_step: stepId, p_approve: approve, p_staff: ctx.staff.id, p_comment: comment, p_conditions: conditions }));
  if (status !== "pending") {
    await afterOutcome(ctx, request.vendor_id, request.subject_type as Subject, status);
    await notify(ctx, { title: `${status.replaceAll("_", " ")}: ${request.title}`, staffId: request.requested_by, dedupeKey: `approval-done:${request.id}` });
  }
  return status;
}

/**
 * The database applied the outcome together with the decision. What follows is catch-up that is safe to
 * repeat: if it fails, refreshWorkspace rescores anything still flagged.
 */
async function afterOutcome(ctx: Ctx, vendorId: string | null, subject: Subject, status: string) {
  if (!vendorId) return;
  if (subject === "vendor_onboarding") {
    await runAutomations(ctx, { trigger: "vendor_status_changed", key: `${vendorId}:${status}:${Date.now()}`, vendorId, fields: { status } });
  }
  if (subject === "risk_exception" || subject === "score_override") await rescoreVendor(ctx, vendorId, `${subject.replace("_", " ")} ${status}`);
}
