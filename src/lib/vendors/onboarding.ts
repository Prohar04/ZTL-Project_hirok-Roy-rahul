import "server-only";

import { screenVendor } from "@/lib/adapters/screening";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addMonths, today } from "@/lib/domain/dates";
import { hasSensitiveData } from "@/lib/domain/scoring";
import { label } from "@/lib/i18n/en";
import { assignQuestionnaire } from "@/lib/questionnaires/service";
import { startAssessment } from "@/lib/risk/assessments";
import { rescoreVendor } from "@/lib/risk/rescore";
import type { Ctx } from "@/lib/tenancy/context";
import { openApproval } from "@/lib/workflow/approvals";
import { createTask } from "@/lib/workflow/events";
import { transitionVendor } from "@/lib/workflow/vendor-transition";

import { checklist, manualStatuses, requiredDocuments } from "./rules";

const STOPPED = "Onboarding setup stopped";
const beforeApproval = ["requested", "screening", "collecting_information", "in_assessment"];

export async function getVendor(ctx: Ctx, vendorId: string) {
  return must(
    ctx
      .sys()
      .from("vendors")
      .select("*")
      .eq("id", vendorId)
      .eq("workspace_id", ctx.workspace.id)
      .single(),
  );
}

/** The tier's required documents and whether evidence on file satisfies each. Works for any vendor. */
export async function loadChecklist(ctx: Ctx, vendor: { id: string; tier: string | null }) {
  const db = ctx.sys();
  const [config, evidence] = await Promise.all([
    must(
      db
        .from("industry_configurations")
        .select("required_documents")
        .eq("workspace_id", ctx.workspace.id)
        .eq("active", true)
        .limit(1),
    ),
    must(
      db
        .from("evidence_documents")
        .select("type, status, expires_at")
        .eq("workspace_id", ctx.workspace.id)
        .eq("vendor_id", vendor.id),
    ),
  ]);
  return checklist(
    requiredDocuments(config[0]?.required_documents, vendor.tier, ctx.workspace.risk_appetite),
    evidence,
    today(ctx.workspace.timezone),
  );
}

/** Screening, initial score, assessment and questionnaire. Each step checks what already exists, so it can be rerun. */
async function provision(ctx: Ctx, vendorId: string) {
  const db = ctx.sys();
  let vendor = await getVendor(ctx, vendorId);
  if (!beforeApproval.includes(vendor.status))
    throw new ApiError(400, "not_onboarding", "This vendor is past onboarding setup.");

  const scores = await must(
    db
      .from("risk_scores")
      .select("id")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .limit(1),
  );
  if (!scores.length) await rescoreVendor(ctx, vendorId, "Initial score at onboarding");

  if (vendor.status === "requested") {
    await transitionVendor(ctx, vendorId, "screening", "Onboarding started");
    vendor = await getVendor(ctx, vendorId);
  }
  if (vendor.status === "screening") {
    const { matches } = await screenVendor(ctx, vendorId);
    await transitionVendor(
      ctx,
      vendorId,
      "collecting_information",
      matches
        ? `${matches} possible screening match(es) to review`
        : "Screening returned no matches",
    );
    if (matches) {
      await createTask(ctx, {
        title: `Confirm or dismiss screening matches: ${vendor.name}`,
        vendor_id: vendorId,
        assignee_role: "compliance",
        priority: "high",
        source: "system",
        link: `/app/vendors/${vendorId}?tab=risk`,
        dedupe_key: `screening:${vendorId}`,
        dueInDays: 3,
      });
    }
  }

  const assessments = await must(
    db
      .from("assessments")
      .select("id")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .eq("trigger", "onboarding")
      .limit(1),
  );
  const assessmentId =
    assessments[0]?.id ??
    (await startAssessment(ctx, {
      vendorId,
      title: `Onboarding assessment: ${vendor.name}`,
      trigger: "onboarding",
      dueInDays: 14,
    }));
  const assignments = await must(
    db
      .from("questionnaire_assignments")
      .select("id")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .limit(1),
  );
  if (!assignments.length)
    await assignQuestionnaire(ctx, { vendorId, assessmentId, dueInDays: 14 });

  await createTask(ctx, {
    title: `Complete the onboarding checklist: ${vendor.name}`,
    vendor_id: vendorId,
    assignee_role: "procurement",
    source: "system",
    link: `/app/vendors/${vendorId}`,
    dedupe_key: `onboarding:${vendorId}`,
    dueInDays: 14,
  });
}

/** Runs setup and records any failure on the vendor, so it is visible and can be retried. */
export async function resumeOnboarding(
  ctx: Ctx,
  vendorId: string,
): Promise<{ ok: boolean; message: string }> {
  const db = ctx.sys();
  const mark = (blockers: string | null) =>
    db.from("vendors").update({ blockers }).eq("id", vendorId).eq("workspace_id", ctx.workspace.id);
  try {
    await provision(ctx, vendorId);
  } catch (error) {
    if (!(error instanceof ApiError)) console.error("Onboarding setup failed:", error);
    const reason =
      error instanceof ApiError
        ? error.message
        : "an internal step failed. Retry from the vendor page.";
    await must(mark(`${STOPPED}: ${reason}`.slice(0, 500)));
    return { ok: false, message: `${STOPPED}: ${reason}` };
  }
  const vendor = await getVendor(ctx, vendorId);
  if (vendor.blockers?.startsWith(STOPPED)) await must(mark(null));
  return {
    ok: true,
    message: "Onboarding started: screening, assessment and questionnaire are ready.",
  };
}

/** Sends a vendor to its approval chain. Missing documents need a written reason; open sanctions matches block. */
export async function submitForApproval(ctx: Ctx, vendorId: string, note: string) {
  const db = ctx.sys();
  let vendor = await getVendor(ctx, vendorId);
  if (!["collecting_information", "in_assessment", "pending_approval"].includes(vendor.status)) {
    throw new ApiError(400, "not_ready", "Finish onboarding setup before submitting for approval.");
  }
  const matches = await must(
    db
      .from("screening_matches")
      .select("status")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .in("status", ["possible", "confirmed"]),
  );
  if (matches.some((m) => m.status === "possible"))
    throw new ApiError(
      400,
      "screening_open",
      "A person must confirm or dismiss the screening matches first.",
    );
  if (matches.length)
    throw new ApiError(
      400,
      "sanctions_confirmed",
      "This vendor has a confirmed screening match and cannot be submitted for approval. Reject it instead.",
    );

  const missing = (await loadChecklist(ctx, vendor))
    .filter((item) => item.state !== "received")
    .map((item) => label(item.type));
  if (missing.length && !note)
    throw new ApiError(
      400,
      "checklist_incomplete",
      `Explain why this can go to approval without: ${missing.join(", ")}.`,
    );

  await must(
    db
      .from("intake_requests")
      .update({ status: "in_progress" })
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .in("status", ["submitted", "screening"]),
  );
  const reason = [
    missing.length ? `Submitted without ${missing.join(", ")}.` : "Checklist complete.",
    note,
  ]
    .join(" ")
    .trim();
  if (vendor.status === "collecting_information")
    await transitionVendor(ctx, vendorId, "in_assessment", "Information collected");
  if (vendor.status !== "pending_approval")
    await transitionVendor(ctx, vendorId, "pending_approval", reason);
  vendor = await getVendor(ctx, vendorId);
  // apply_approval moves the subject from pending_approval, so the subject is the vendor itself.
  return openApproval(ctx, {
    subject: "vendor_onboarding",
    subjectId: vendorId,
    vendorId,
    title: `Onboard ${vendor.name}`,
    tier: vendor.tier,
    // shortcut: policy thresholds compare the vendor's own currency; convert with exchange_rates if policies must be exact.
    amount: vendor.annual_value,
    sensitive: hasSensitiveData(vendor.data_types),
  });
}

/** A person's status change. Keeps the pending approval, intake request and review dates in step. */
export async function changeStatus(ctx: Ctx, vendorId: string, to: string, reason: string) {
  const db = ctx.sys({ reason });
  const vendor = await getVendor(ctx, vendorId);
  if (!(manualStatuses(vendor.status) as string[]).includes(to)) {
    throw new ApiError(
      400,
      "invalid_transition",
      `A vendor cannot be moved from ${label(vendor.status).toLowerCase()} to ${label(to).toLowerCase()} here.`,
    );
  }
  await transitionVendor(ctx, vendorId, to, reason);
  const ws = ctx.workspace.id;

  if (vendor.status === "pending_approval") {
    const open = await must(
      db
        .from("approval_requests")
        .update({ status: "cancelled" })
        .eq("workspace_id", ws)
        .eq("subject_type", "vendor_onboarding")
        .eq("subject_id", vendorId)
        .eq("status", "pending")
        .select("id"),
    );
    for (const request of open) {
      await must(
        db
          .from("approval_steps")
          .update({ status: "skipped" })
          .eq("workspace_id", ws)
          .eq("request_id", request.id)
          .in("status", ["waiting", "pending"]),
      );
    }
  }
  if (to === "rejected") {
    await must(
      db
        .from("intake_requests")
        .update({ status: "rejected", decision_reason: reason })
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .in("status", ["submitted", "screening", "in_progress"]),
    );
  }
  if (vendor.status === "rejected") {
    await must(
      db
        .from("intake_requests")
        .update({ status: "in_progress", decision_reason: null })
        .eq("workspace_id", ws)
        .eq("vendor_id", vendorId)
        .eq("status", "rejected"),
    );
  }
  if (to === "active" && ["approved", "approved_with_conditions"].includes(vendor.status)) {
    const config = await must(
      db
        .from("industry_configurations")
        .select("review_cadence_months")
        .eq("workspace_id", ws)
        .eq("active", true)
        .limit(1),
    );
    const months =
      (config[0]?.review_cadence_months as Record<string, number> | undefined)?.[
        vendor.tier ?? "critical"
      ] ?? 12;
    await must(
      db
        .from("vendors")
        .update({
          next_review_date: addMonths(today(ctx.workspace.timezone), months),
          stage_due_date: null,
        })
        .eq("id", vendorId)
        .eq("workspace_id", ws),
    );
  }
}
