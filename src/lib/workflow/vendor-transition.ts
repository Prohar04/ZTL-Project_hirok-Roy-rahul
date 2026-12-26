import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { canTransition } from "@/lib/domain/vendor-status";
import type { Ctx } from "@/lib/tenancy/context";

import { runAutomations } from "./events";

/** The only way a vendor changes status. Authorise the caller first. */
export async function transitionVendor(ctx: Ctx, vendorId: string, to: string, reason: string) {
  const db = ctx.sys({ reason });
  const vendor = await must(db.from("vendors").select("id, status, tier").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  if (vendor.status === to) return;
  // Only an approval decision (in the database) approves, or rejects something awaiting approval.
  if (to === "approved" || to === "approved_with_conditions" || (vendor.status === "pending_approval" && to === "rejected")) {
    throw new ApiError(400, "needs_approval", "That status is set by the approval decision, in My Tasks.");
  }
  if (!canTransition(vendor.status, to)) {
    throw new ApiError(400, "invalid_transition", `A vendor cannot move from ${vendor.status.replaceAll("_", " ")} to ${to.replaceAll("_", " ")}.`);
  }
  await must(db.rpc("transition_vendor", { p_vendor: vendorId, p_from: vendor.status, p_to: to, p_reason: reason, p_staff: ctx.staff.id }));
  await runAutomations(ctx, { trigger: "vendor_status_changed", key: `${vendorId}:${to}:${Date.now()}`, vendorId, fields: { status: to, tier: vendor.tier ?? "" } });
}
