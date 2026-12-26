import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";
import type { Database } from "@/types/database";

type Table = keyof Database["public"]["Tables"];

const exported: Table[] = [
  "organization_profiles",
  "industry_configurations",
  "departments",
  "staff",
  "vendors",
  "vendor_contacts",
  "vendor_services",
  "vendor_identifiers",
  "vendor_relationships",
  "vendor_status_history",
  "intake_requests",
  "portal_links",
  "risk_models",
  "risk_model_factors",
  "assessments",
  "risk_factor_values",
  "risk_scores",
  "score_overrides",
  "findings",
  "remediation_actions",
  "risk_exceptions",
  "questionnaire_templates",
  "questionnaire_versions",
  "questions",
  "control_mappings",
  "questionnaire_assignments",
  "evidence_documents",
  "answers",
  "comments",
  "contracts",
  "contract_versions",
  "contract_fields",
  "clause_playbooks",
  "contract_clauses",
  "obligations",
  "renewals",
  "exchange_rates",
  "budgets",
  "quotes",
  "purchase_orders",
  "purchase_order_items",
  "invoices",
  "spend_records",
  "savings_records",
  "performance_reviews",
  "sla_metrics",
  "incidents",
  "monitoring_events",
  "screening_matches",
  "approval_policies",
  "approval_requests",
  "approval_steps",
  "tasks",
  "automation_rules",
  "automation_executions",
  "ai_tasks",
  "ai_actions",
  "ai_approvals",
  "ai_policies",
  "ai_memories",
  "knowledge_documents",
  "knowledge_chunks",
  "drafts",
  "integration_accounts",
  "audit_events",
  "webhook_events",
  "notification_events",
  "subscription_records",
  "saved_views",
];
// Credential hashes and search internals are not the visitor's data; page text is in the original files.
const omitted = ["token_hash", "embedding", "search", "pages"];
const PAGE = 1000;

/** The visitor's workspaces as one JSON document, written table by table. */
export function exportStream(ctx: Ctx) {
  const db = ctx.sys();
  async function* chunks() {
    const workspaces = await must(
      db.from("workspaces").select("*").eq("owner_user_id", ctx.userId).eq("status", "active"),
    );
    yield `{"exported_at":${JSON.stringify(new Date().toISOString())},"workspaces":[`;
    for (const [w, workspace] of workspaces.entries()) {
      yield `${w ? "," : ""}{"workspace":${JSON.stringify(workspace)},"tables":{`;
      for (const [t, table] of exported.entries()) {
        yield `${t ? "," : ""}"${table}":[`;
        for (let from = 0; ; from += PAGE) {
          const rows = (await must(
            db
              .from(table as "vendors")
              .select("*")
              .eq("workspace_id", workspace.id)
              .order("id")
              .range(from, from + PAGE - 1),
          )) as Record<string, unknown>[];
          const json = rows.map((row) =>
            JSON.stringify(row, (key, value) => (omitted.includes(key) ? undefined : value)),
          );
          if (json.length) yield `${from ? "," : ""}${json.join(",")}`;
          if (rows.length < PAGE) break;
        }
        yield "]";
      }
      yield "}}";
    }
    yield "]}";
  }
  const iterator = chunks();
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await iterator.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (error) {
        console.error("Export failed:", error);
        controller.error(error); // the download fails visibly instead of looking complete
      }
    },
  });
}

async function listFiles(ctx: Ctx, folder: string): Promise<string[]> {
  const entries = await must(ctx.sys().storage.from("documents").list(folder, { limit: 1000 }));
  const nested = await Promise.all(
    // Folders have no id.
    entries.map((entry) =>
      entry.id
        ? Promise.resolve([`${folder}/${entry.name}`])
        : listFiles(ctx, `${folder}/${entry.name}`),
    ),
  );
  return nested.flat();
}

/** Removes the visitor's files first, then every record and the anonymous user. Stops if a file cannot go. */
export async function deleteMyData(ctx: Ctx) {
  const db = ctx.sys({ reason: "Delete my data" });
  const workspaces = await must(db.from("workspaces").select("id").eq("owner_user_id", ctx.userId));
  const files = (await Promise.all(workspaces.map((w) => listFiles(ctx, w.id)))).flat();
  for (let i = 0; i < files.length; i += 100) {
    const batch = files.slice(i, i + 100);
    const removed = await must(db.storage.from("documents").remove(batch));
    if (removed.length !== batch.length) {
      throw new ApiError(
        500,
        "files_remain",
        "Some files could not be removed, so nothing else was deleted. Please try again.",
      );
    }
  }
  await must(db.rpc("delete_my_data"));
}
