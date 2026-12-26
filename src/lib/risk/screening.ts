import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { createTask } from "@/lib/workflow/events";
import type { Ctx } from "@/lib/tenancy/context";

import { rescoreVendor } from "./rescore";

/** Only a person decides a screening match. Confirming one floors the score. */
export async function decideScreening(ctx: Ctx, id: string, confirm: boolean, reason: string) {
  const rows = await must(
    ctx.sys({ reason }).from("screening_matches")
      .update({ status: confirm ? "confirmed" : "dismissed", reason, decided_by: ctx.staff.id, decided_at: new Date().toISOString() })
      .eq("id", id).eq("workspace_id", ctx.workspace.id).eq("status", "possible").select("vendor_id, matched_name"),
  );
  const match = rows[0];
  if (!match) throw new ApiError(409, "already_decided", "This match was already decided.");
  await rescoreVendor(ctx, match.vendor_id, `Screening match ${confirm ? "confirmed" : "dismissed"}: ${match.matched_name}`);
  if (confirm) {
    await createTask(ctx, {
      title: `Confirmed screening match: decide whether to suspend (${match.matched_name})`, vendor_id: match.vendor_id,
      priority: "critical", assignee_role: "compliance", source: "system", link: `/app/vendors/${match.vendor_id}`, dedupe_key: `screening:${id}`, dueInDays: 2,
    });
  }
}
