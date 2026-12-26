import "server-only";

import { must } from "@/lib/db";
import { startAssessment } from "@/lib/risk/assessments";
import { addDays, today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";
import type { TablesInsert } from "@/types/database";

type Notice = { title: string; body?: string; link?: string; staffId?: string | null; role?: string; dedupeKey: string; email?: boolean };

/** In-app notification. `email: true` records a clearly simulated email; nothing is ever sent. */
export async function notify(ctx: Ctx, notice: Notice) {
  await must(
    ctx.sys({ actor: "system" }).from("notification_events").upsert(
      {
        workspace_id: ctx.workspace.id, title: notice.title, body: notice.body, link: notice.link,
        recipient_id: notice.staffId, recipient_role: notice.role, dedupe_key: notice.dedupeKey,
        delivery: notice.email ? "simulated_email" : "in_app",
      },
      { onConflict: "workspace_id,dedupe_key", ignoreDuplicates: true },
    ),
  );
}

/** Creates a task once per `dedupe_key`. */
export async function createTask(ctx: Ctx, task: Omit<TablesInsert<"tasks">, "workspace_id"> & { dueInDays?: number }) {
  const { dueInDays = 7, ...row } = task;
  await must(
    ctx.sys().from("tasks").upsert(
      { due_date: addDays(today(ctx.workspace.timezone), dueInDays), ...row, workspace_id: ctx.workspace.id },
      { onConflict: "workspace_id,dedupe_key", ignoreDuplicates: true },
    ),
  );
}

export type AutomationEvent = {
  trigger: "monitoring_event" | "evidence_expired" | "vendor_status_changed" | "finding_opened";
  /** Stable id of what happened, so replaying it runs nothing twice. */
  key: string;
  vendorId: string | null;
  fields: Record<string, string>;
};

/** Trigger-condition-action rules, run through the same operations and permissions as people use. */
export async function runAutomations(ctx: Ctx, event: AutomationEvent): Promise<string[]> {
  const db = ctx.sys({ actor: "system", reason: `Automation on ${event.trigger}` });
  const rules = await must(db.from("automation_rules").select("*").eq("workspace_id", ctx.workspace.id).eq("trigger", event.trigger).eq("enabled", true));
  const done: string[] = [];
  for (const rule of rules) {
    if (rule.condition_field && event.fields[rule.condition_field] !== rule.condition_value) continue;
    // The unique execution row is the lock: a replay inserts nothing and is skipped.
    const { error: seen } = await db.from("automation_executions").insert({ workspace_id: ctx.workspace.id, rule_id: rule.id, event_key: event.key, status: "succeeded" });
    if (seen?.code === "23505") continue;
    // Any other failure must surface, or the rule would be skipped without a trace.
    if (seen) throw new Error(`Could not start automation: ${seen.message}`);
    try {
      const key = `auto:${rule.id}:${event.key}`;
      if (rule.action === "create_task") {
        await createTask(ctx, { title: rule.action_title, vendor_id: event.vendorId, assignee_role: rule.action_role, source: "automation", dedupe_key: key });
      } else if (rule.action === "notify") {
        await notify(ctx, { title: rule.action_title, role: rule.action_role, dedupeKey: key, link: event.vendorId ? `/app/vendors/${event.vendorId}` : undefined });
      } else if (event.vendorId) {
        await startAssessment(ctx, { vendorId: event.vendorId, title: rule.action_title, trigger: "monitoring_event" });
      } else {
        await must(db.from("automation_executions").update({ status: "blocked", detail: "No vendor to assess." }).eq("rule_id", rule.id).eq("event_key", event.key));
        continue;
      }
      done.push(`${rule.name}: ${rule.action.replace("_", " ")}`);
    } catch (error) {
      console.error("Automation failed:", error);
      const { error: statusError } = await db.from("automation_executions").update({ status: "failed", detail: String(error).slice(0, 300) }).eq("rule_id", rule.id).eq("event_key", event.key);
      if (statusError) console.error("Could not record the automation failure:", statusError.message);
    }
  }
  return done;
}
