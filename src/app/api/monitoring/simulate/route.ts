import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { normalise } from "@/lib/monitoring/events";
import { ingestEvent } from "@/lib/monitoring/pipeline";
import { eventTypes } from "@/lib/monitoring/scenarios";
import { rateLimit, requireContext } from "@/lib/tenancy/context";

const body = z.object({
  vendorId: z.uuid(),
  eventId: z.string().trim().max(200).nullish(),
  type: z.enum(eventTypes),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().min(1).max(200),
  detail: z.string().trim().max(4000).nullish(),
  reportedName: z.string().trim().max(200).nullish(),
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("monitoring.manage");
  const { vendorId, reportedName, eventId, ...input } = await parseJson(request, body);
  await rateLimit(ctx.sys(), `simulate:${ctx.userId}`, 60, 3600);
  const vendor = await must(ctx.sys().from("vendors").select("name, domain").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  // A different reported name drops the domain, to show how a doubtful match behaves.
  const event = normalise({
    ...input,
    eventId: eventId || `sim-${crypto.randomUUID()}`,
    vendorName: reportedName || vendor.name,
    vendorDomain: reportedName ? null : vendor.domain,
    matchedName: input.type === "sanctions_hit" ? `${reportedName || vendor.name} Trading FZE (simulated entry)` : null,
  }, "simulator");
  return ingestEvent(ctx, event, true);
});
