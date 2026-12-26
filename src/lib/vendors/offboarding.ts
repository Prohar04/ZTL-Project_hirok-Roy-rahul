import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { createDraft } from "@/lib/drafting/service";
import type { Ctx } from "@/lib/tenancy/context";
import { createTask } from "@/lib/workflow/events";
import { transitionVendor } from "@/lib/workflow/vendor-transition";

import { getVendor } from "./onboarding";

export const offboardingEvidence = ["access_removal", "data_return"] as const;

export async function startOffboarding(ctx: Ctx, vendorId: string, reason: string) {
  const vendor = await getVendor(ctx, vendorId);
  await transitionVendor(ctx, vendorId, "offboarding", reason);
  for (const type of offboardingEvidence) {
    await createTask(ctx, {
      title: `${type === "access_removal" ? "Remove access" : "Confirm data return or deletion"}: ${vendor.name}`,
      vendor_id: vendorId,
      assignee_role: "procurement",
      priority: "high",
      source: "system",
      link: `/app/vendors/${vendorId}?tab=offboarding`,
      dedupe_key: `offboard:${type}:${vendorId}:${today(ctx.workspace.timezone)}`,
    });
  }
}

/** A written confirmation, kept in the evidence library. Uploaded files of the same types count too. */
export async function recordOffboardingEvidence(
  ctx: Ctx,
  vendorId: string,
  input: { type: (typeof offboardingEvidence)[number]; summary: string; confirmed_by: string },
) {
  const vendor = await getVendor(ctx, vendorId);
  if (vendor.status !== "offboarding")
    throw new ApiError(400, "not_offboarding", "Start offboarding first.");
  await must(
    ctx
      .sys({ reason: input.summary })
      .from("evidence_documents")
      .insert({
        workspace_id: ctx.workspace.id,
        vendor_id: vendorId,
        type: input.type,
        title: `${label(input.type)}: ${vendor.name}`,
        issuer: input.confirmed_by,
        valid_from: today(ctx.workspace.timezone),
        status: "valid",
        pages: [
          `${input.summary}\n\nConfirmed by ${input.confirmed_by}. Recorded by ${ctx.staff.name}.`,
        ],
      }),
  );
}

/** Evidence recorded since offboarding began; the database trigger enforces the same rule. */
export async function offboardingState(
  ctx: Ctx,
  vendor: { id: string; status: string; stage_entered_at: string },
) {
  let query = ctx
    .sys()
    .from("evidence_documents")
    .select("id, type, title, issuer, status, created_at")
    .eq("workspace_id", ctx.workspace.id)
    .eq("vendor_id", vendor.id)
    .in("type", [...offboardingEvidence])
    .order("created_at");
  if (vendor.status === "offboarding") query = query.gte("created_at", vendor.stage_entered_at);
  const evidence = await must(query);
  const missing = offboardingEvidence.filter(
    (type) => !evidence.some((e) => e.type === type && e.status === "valid"),
  );
  return { evidence, missing };
}

/** Creates the audit pack once. Separate from completion so a failure can be retried. */
export async function createAuditPack(ctx: Ctx, vendorId: string) {
  const vendor = await getVendor(ctx, vendorId);
  if (vendor.status !== "offboarded")
    throw new ApiError(400, "not_offboarded", "Complete offboarding first.");
  const existing = await must(
    ctx
      .sys()
      .from("drafts")
      .select("id")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .eq("kind", "audit_pack")
      .limit(1),
  );
  return existing[0]?.id ?? (await createDraft(ctx, { kind: "audit_pack", vendorId }));
}

export async function completeOffboarding(ctx: Ctx, vendorId: string) {
  const vendor = await getVendor(ctx, vendorId);
  if (vendor.status !== "offboarding")
    throw new ApiError(400, "not_offboarding", "This vendor is not being offboarded.");
  const { missing } = await offboardingState(ctx, vendor);
  if (missing.length)
    throw new ApiError(
      400,
      "evidence_missing",
      `Record evidence first: ${missing.map((type) => label(type).toLowerCase()).join(" and ")}.`,
    );

  const db = ctx.sys({ reason: "Offboarding completed" });
  await must(
    db
      .from("portal_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .is("revoked_at", null),
  );
  await transitionVendor(ctx, vendorId, "offboarded", "Access removal and data return evidenced");
  await must(
    db
      .from("tasks")
      .update({ status: "done" })
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId)
      .eq("status", "open")
      .like("dedupe_key", "offboard:%"),
  );
  await must(
    db
      .from("vendors")
      .update({ stage_due_date: null, next_review_date: null, blockers: null })
      .eq("id", vendorId)
      .eq("workspace_id", ctx.workspace.id),
  );

  try {
    await createAuditPack(ctx, vendorId);
  } catch (error) {
    console.error("Audit pack failed:", error);
    return {
      message:
        "Offboarded and portal links revoked. The audit pack could not be created: retry it from this page.",
    };
  }
  return { message: "Offboarded. Portal links revoked and audit pack drafted." };
}
