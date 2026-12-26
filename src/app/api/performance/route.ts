import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { performanceInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

/** Records a quality review, an incident or a service-level measurement. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("vendor.edit");
  const input = await parseJson(request, performanceInput);
  const db = ctx.sys();
  const workspace_id = ctx.workspace.id;
  const vendor_id = input.vendorId;
  await must(db.from("vendors").select("id").eq("id", vendor_id).eq("workspace_id", workspace_id).single());

  if (input.type === "review") {
    await must(db.from("performance_reviews").insert({
      workspace_id, vendor_id, period: input.period, quality: input.quality, delivery: input.delivery, support: input.support,
      comment: input.comment, reviewer_id: ctx.staff.id,
    }));
  } else if (input.type === "incident") {
    await must(db.from("incidents").insert({
      workspace_id, vendor_id, title: input.title, description: input.description, severity: input.severity, occurred_on: input.occurredOn,
    }));
  } else {
    await must(db.from("sla_metrics").insert({
      workspace_id, vendor_id, metric: input.metric, period: input.period, target: input.target, actual: input.actual, breached: input.breached,
    }));
  }
  return null;
});

export const PATCH = apiHandler(async (request: Request) => {
  const ctx = await requireContext("vendor.edit");
  const { incidentId } = await parseJson(request, z.object({ incidentId: z.uuid() }));
  await must(ctx.sys().from("incidents").update({ status: "resolved" }).eq("id", incidentId).eq("workspace_id", ctx.workspace.id).select("id").single());
  return { message: "Incident resolved." };
});
