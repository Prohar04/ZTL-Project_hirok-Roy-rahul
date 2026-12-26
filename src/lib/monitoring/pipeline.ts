import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { startAssessment } from "@/lib/risk/assessments";
import { onFindingOpened } from "@/lib/risk/findings";
import { rescoreVendor } from "@/lib/risk/rescore";
import { createTask, notify, runAutomations } from "@/lib/workflow/events";
import type { Ctx } from "@/lib/tenancy/context";
import type { Json, Tables } from "@/types/database";

import { factorImpact, findingDomain, matchVendor, type MonitoringEvent } from "./events";
import type { EventType } from "./scenarios";

type Row = Tables<"monitoring_events">;
type Severity = "low" | "medium" | "high" | "critical";

export async function logDelivery(ctx: Ctx, provider: string, eventId: string, status: "processed" | "duplicate" | "failed", error?: string) {
  await must(ctx.sys({ actor: "system" }).from("webhook_events").insert({ workspace_id: ctx.workspace.id, provider, event_id: eventId, status, error }));
}

/** Every side effect is keyed by the event row, so running this twice changes nothing the second time. */
async function react(ctx: Ctx, row: Row, event: MonitoringEvent, vendorId: string) {
  const db = ctx.sys({ actor: "system", reason: `Monitoring: ${row.title}` });
  const type = row.type as EventType;
  const severity = row.severity as Severity;
  const serious = severity === "high" || severity === "critical";
  const link = `/app/vendors/${vendorId}`;
  const actions: string[] = [];

  const vendor = await must(db.from("vendors").select("name, business_owner_id").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  const before = await must(db.from("risk_scores").select("score").eq("vendor_id", vendorId).order("computed_at", { ascending: false }).limit(1));

  const source = `Monitoring: ${row.id}`;
  for (const { factor, value } of factorImpact(type, severity)) {
    const values = await must(db.from("risk_factor_values").select("value, source").eq("vendor_id", vendorId).eq("factor_key", factor).eq("status", "accepted").order("observed_at", { ascending: false }));
    if (values.some((v) => v.source === source)) continue;
    // A feed may raise a factor, never lower it.
    await must(db.from("risk_factor_values").insert({
      workspace_id: ctx.workspace.id, vendor_id: vendorId, factor_key: factor, value: Math.max(value, values[0]?.value ?? 0),
      source, proposed_by: "monitoring", status: "accepted", confidence: Number(row.match_confidence ?? 1),
    }));
    actions.push(`Raised ${factor.replaceAll("_", " ")}`);
  }

  let breaches = 0;
  if (type === "sla_breach") {
    const recent = await must(db.from("monitoring_events").select("id").eq("vendor_id", vendorId).eq("type", "sla_breach").gte("created_at", addDays(today(ctx.workspace.timezone), -90)));
    breaches = recent.length;
    if (breaches > 1) actions.push(`${breaches} SLA misses in 90 days`);
  }

  if (type === "sanctions_hit") {
    const matched = event.matchedName ?? event.vendorName;
    const known = await must(db.from("screening_matches").select("id").eq("vendor_id", vendorId).eq("matched_name", matched).limit(1));
    if (!known.length) {
      await must(db.from("screening_matches").insert({ workspace_id: ctx.workspace.id, vendor_id: vendorId, list_name: "Simulated Consolidated Sanctions List", matched_name: matched, score: 0.7, simulated: row.simulated }));
      actions.push("Recorded a possible screening match for a person to decide");
    }
    await createTask(ctx, { title: `Review possible sanctions match: ${vendor.name}`, vendor_id: vendorId, priority: "critical", assignee_role: "compliance", source: "monitoring", link, dedupe_key: `monitoring:${row.id}:screening`, dueInDays: 2 });
  } else if (serious || breaches > 1) {
    const existing = await must(db.from("findings").select("*").eq("vendor_id", vendorId).eq("citation->>event_id", row.id).limit(1));
    const finding = existing[0] ?? await must(db.from("findings").insert({
      workspace_id: ctx.workspace.id, vendor_id: vendorId, title: row.title, description: row.detail,
      domain: findingDomain[type], severity: severity === "critical" ? "critical" : "high", source: "monitoring", status: "open",
      due_date: addDays(today(ctx.workspace.timezone), 30), citation: { event_id: row.id, provider: row.provider } as NonNullable<Json>,
    }).select("*").single());
    if (!existing[0]) actions.push(`Opened a ${finding.severity} finding`);
    await onFindingOpened(ctx, finding);
  }

  const score = await rescoreVendor(ctx, vendorId, `Monitoring: ${row.title}`);
  const from = before[0]?.score;
  actions.push(from === undefined || from === score.score ? `Score ${score.score}` : `Score ${from} → ${score.score}`);

  if (type === "certificate_expiry") {
    actions.push(...(await runAutomations(ctx, { trigger: "evidence_expired", key: row.id, vendorId, fields: { type } })));
  }
  await createTask(ctx, {
    title: type === "certificate_expiry" ? `Request current evidence from ${vendor.name}` : `Follow up: ${row.title}`,
    vendor_id: vendorId, priority: severity, assignee_role: "risk_analyst", source: "monitoring", link, dedupe_key: `monitoring:${row.id}:review`, dueInDays: serious ? 3 : 10,
  });
  actions.push("Opened a follow-up task");
  if (serious) {
    await startAssessment(ctx, { vendorId, title: `Reassessment: ${row.title}`.slice(0, 160), trigger: "monitoring_event" });
    actions.push("Reassessment open");
  }
  await notify(ctx, {
    title: `${vendor.name}: ${row.title}`, staffId: vendor.business_owner_id, role: vendor.business_owner_id ? undefined : "risk_analyst",
    link, dedupeKey: `monitoring:${row.id}`, email: true,
  });
  actions.push("Owner notified");
  return actions;
}

/** Resolves the vendor, reacts, and records what happened. A failure is stored and can be retried. */
async function processRow(ctx: Ctx, row: Row, event: MonitoringEvent) {
  const db = ctx.sys({ actor: "system" });
  try {
    let { vendor_id: vendorId, match_status: status, match_confidence: confidence, match_reason: reason } = row;
    if (status !== "confirmed" || !vendorId) {
      const vendors = await must(db.from("vendors").select("id, name, domain, website").eq("workspace_id", ctx.workspace.id).neq("status", "offboarded"));
      const match = matchVendor(event, vendors);
      ({ vendorId, status, confidence, reason } = match);
      await must(db.from("monitoring_events").update({ vendor_id: vendorId, match_status: status, match_confidence: confidence, match_reason: reason }).eq("id", row.id));
    }
    const confirmed = status === "confirmed" && vendorId;
    const actions = await runAutomations(ctx, {
      // The match status is part of the key: confirming a possible match runs the rules again.
      trigger: "monitoring_event", key: `${row.id}:${status}`, vendorId: confirmed ? vendorId : null,
      fields: { type: row.type, severity: row.severity, match_status: status },
    });
    if (confirmed) {
      actions.push(...(await react(ctx, { ...row, vendor_id: vendorId, match_confidence: confidence }, event, vendorId!)));
    } else {
      await createTask(ctx, {
        title: `${status === "possible" ? "Confirm vendor match" : "Identify vendor"} for: ${row.title}`, priority: row.severity, assignee_role: "risk_analyst",
        source: "monitoring", link: "/app/monitoring", dedupe_key: `monitoring:${row.id}:match`, dueInDays: 3,
      });
      actions.push(status === "possible" ? "Waiting for a person to confirm the vendor" : "No vendor matched; task opened");
    }
    await must(db.from("monitoring_events").update({ status: "processed", error: null, actions: actions as NonNullable<Json> }).eq("id", row.id));
    return { actions, matchStatus: status };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Processing failed";
    // Recording the failure must not replace the error that caused it.
    try {
      await must(db.from("monitoring_events").update({ status: "error", error: message }).eq("id", row.id));
      await logDelivery(ctx, row.provider, row.provider_event_id, "failed", message);
    } catch (recording) {
      console.error("Could not record the failed monitoring event:", recording);
    }
    throw error;
  }
}

/** The one path for every inbound event: webhook, simulator, replay and retry. */
// shortcut: two simultaneous first deliveries of one event could both react; claim the row in SQL if a provider sends concurrently.
export async function ingestEvent(ctx: Ctx, event: MonitoringEvent, simulated: boolean) {
  const db = ctx.sys({ actor: "system" });
  await must(db.from("monitoring_events").upsert(
    {
      workspace_id: ctx.workspace.id, provider: event.provider, provider_event_id: event.eventId, type: event.type, severity: event.severity,
      title: event.title, detail: event.detail, payload: event as unknown as NonNullable<Json>, match_status: "unmatched", simulated,
    },
    { onConflict: "workspace_id,provider,provider_event_id", ignoreDuplicates: true },
  ));
  const row = await must(db.from("monitoring_events").select("*").eq("workspace_id", ctx.workspace.id).eq("provider", event.provider).eq("provider_event_id", event.eventId).single());
  if (row.status === "processed") {
    await logDelivery(ctx, event.provider, event.eventId, "duplicate");
    return { duplicate: true, message: "Duplicate delivery: this event was already processed. Nothing changed." };
  }
  const { actions } = await processRow(ctx, row, event);
  await logDelivery(ctx, event.provider, event.eventId, "processed");
  return { duplicate: false, message: actions.join(". ") };
}

const stored = (row: Row): MonitoringEvent => {
  const payload = (row.payload ?? {}) as Partial<MonitoringEvent>;
  return {
    provider: row.provider, eventId: row.provider_event_id, type: row.type as EventType, severity: row.severity as Severity,
    title: row.title, detail: row.detail, vendorName: payload.vendorName ?? "", vendorDomain: payload.vendorDomain ?? null, matchedName: payload.matchedName ?? null,
  };
};

const getEvent = (ctx: Ctx, id: string) => must(ctx.sys().from("monitoring_events").select("*").eq("id", id).eq("workspace_id", ctx.workspace.id).single());

/** Delivers a stored event again: a processed one changes nothing, a failed one is retried. */
export async function replayEvent(ctx: Ctx, id: string) {
  const row = await getEvent(ctx, id);
  return ingestEvent(ctx, stored(row), row.simulated);
}

/** A person settles a possible or unmatched event. Confirming runs the normal reactions. */
export async function resolveMatch(ctx: Ctx, id: string, vendorId: string | null) {
  const row = await getEvent(ctx, id);
  if (row.match_status === "confirmed" || row.match_status === "dismissed") throw new ApiError(409, "already_resolved", "This match was already decided.");
  const db = ctx.sys({ reason: vendorId ? "Vendor match confirmed" : "Vendor match dismissed" });
  await must(db.from("tasks").update({ status: "done" }).eq("workspace_id", ctx.workspace.id).eq("dedupe_key", `monitoring:${row.id}:match`));
  if (!vendorId) {
    await must(db.from("monitoring_events").update({ match_status: "dismissed", match_reason: `Dismissed by ${ctx.staff.name}`, status: "processed" }).eq("id", id));
    return { message: "Match dismissed. No score or record changed." };
  }
  await must(db.from("vendors").select("id").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  const update = { vendor_id: vendorId, match_status: "confirmed", match_confidence: 1, match_reason: `Confirmed by ${ctx.staff.name}`, status: "received" };
  await must(db.from("monitoring_events").update(update).eq("id", id));
  const { actions } = await processRow(ctx, { ...row, ...update }, stored(row));
  return { message: actions.join(". ") };
}
