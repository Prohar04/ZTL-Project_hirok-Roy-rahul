import "server-only";

import { z } from "zod";

import { addDays } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";

export const recordTypes = [
  "vendors", "intake_requests", "assessments", "findings", "risk_exceptions", "score_overrides", "evidence_documents",
  "questionnaire_assignments", "contracts", "contract_fields", "renewals", "purchase_orders", "invoices", "monitoring_events",
  "approval_requests", "approval_steps", "tasks", "drafts", "portal_links", "ai_tasks", "ai_actions", "ai_approvals", "ai_policies",
  "ai_memories", "knowledge_documents", "integration_accounts", "staff", "workspaces",
];
export const actorKinds = ["human", "ai", "vendor", "system"];

const date = z.iso.date().catch("");
const filters = z.object({
  type: z.string().regex(/^[a-z_]*$/).catch(""),
  by: z.enum(["", ...actorKinds] as [string, ...string[]]).catch(""),
  from: date,
  to: date,
});
export type Filters = z.infer<typeof filters>;
export const parseFilters = (params: Record<string, string | undefined>) =>
  filters.parse({ type: params.type ?? "", by: params.by ?? "", from: params.from ?? "", to: params.to ?? "" });

/** Newest first, read as the acting staff member. Dates are UTC days. */
export function auditQuery(ctx: Ctx, { type, by, from, to }: Filters, limit: number) {
  let query = ctx.db.from("audit_events").select("*").eq("workspace_id", ctx.workspace.id).order("id", { ascending: false }).limit(limit);
  if (type) query = query.eq("record_type", type);
  if (by) query = query.eq("actor_kind", by);
  if (from) query = query.gte("created_at", `${from}T00:00:00Z`);
  if (to) query = query.lt("created_at", `${addDays(to, 1)}T00:00:00Z`);
  return query;
}
