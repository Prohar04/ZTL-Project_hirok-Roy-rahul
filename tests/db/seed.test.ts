import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, test } from "vitest";

import { seedWorkspace } from "@/lib/seed";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("tests/db only runs against a local Supabase");
const options = { auth: { persistSession: false, autoRefreshToken: false } };

let db: SupabaseClient<Database>;
const workspaces: Record<string, string> = {};

/** Mirrors POST /api/workspace/bootstrap. */
beforeAll(async () => {
  const auth = createClient(url, key, options);
  const { data, error } = await auth.auth.signInAnonymously();
  if (error) throw error;
  db = createClient<Database>(url, key, {
    ...options,
    global: { headers: { Authorization: `Bearer ${data.session!.access_token}`, "x-app-key": process.env.APP_SERVER_KEY!, "x-system": "1", "x-seed": "1" } },
  });
  for (const kind of ["primary", "isolation"] as const) {
    const started = Date.now();
    const { data: workspace, error: insertError } = await db.from("workspaces").insert({ owner_user_id: data.user!.id, kind, name: kind }).select("*").single();
    if (insertError) throw insertError;
    const member = await db.from("workspace_members").insert({ workspace_id: workspace.id, user_id: data.user!.id });
    if (member.error) throw member.error;
    const staffId = await seedWorkspace(db, workspace);
    const update = await db.from("workspace_members").update({ active_staff_id: staffId }).eq("workspace_id", workspace.id).eq("user_id", data.user!.id);
    if (update.error) throw update.error;
    workspaces[kind] = workspace.id;
    console.log(`seeded ${kind} in ${Date.now() - started}ms`);
  }
}, 90_000);

async function count(table: keyof Database["public"]["Tables"], workspace: string) {
  const { count: total, error } = await db.from(table as "vendors").select("*", { count: "exact", head: true }).eq("workspace_id", workspace);
  if (error) throw new Error(`${table}: ${error.message}`);
  return total ?? 0;
}

describe("demo data", () => {
  test("every module of the primary workspace has records", async () => {
    const tables = [
      "staff", "departments", "vendors", "vendor_contacts", "vendor_services", "vendor_identifiers", "vendor_relationships", "intake_requests",
      "portal_links", "risk_models", "risk_model_factors", "assessments", "risk_factor_values", "risk_scores", "findings", "remediation_actions",
      "risk_exceptions", "questionnaire_templates", "questions", "control_mappings", "questionnaire_assignments", "answers", "evidence_documents",
      "contracts", "contract_versions", "contract_fields", "clause_playbooks", "contract_clauses", "obligations", "renewals", "exchange_rates",
      "budgets", "quotes", "purchase_orders", "purchase_order_items", "invoices", "spend_records", "savings_records", "performance_reviews",
      "sla_metrics", "incidents", "monitoring_events", "screening_matches", "approval_policies", "approval_requests", "approval_steps", "tasks",
      "automation_rules", "ai_policies", "ai_memories", "knowledge_documents", "knowledge_chunks", "drafts", "integration_accounts",
      "audit_events", "notification_events",
    ] as const;
    const empty: string[] = [];
    for (const table of tables) if ((await count(table, workspaces.primary)) === 0 && table !== "portal_links") empty.push(table);
    expect(empty).toEqual([]);
    expect(await count("vendors", workspaces.primary)).toBeGreaterThanOrEqual(25);
  });

  test("the isolation workspace is separate and smaller", async () => {
    const small = await count("vendors", workspaces.isolation);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(await count("vendors", workspaces.primary));
  });

  test("seeded contract citations are exact quotes from the cited page", async () => {
    const { data: fields, error } = await db.from("contract_fields").select("key, quote, page, version_id").eq("workspace_id", workspaces.primary).not("quote", "is", null);
    expect(error).toBeNull();
    const { data: versions } = await db.from("contract_versions").select("id, pages").eq("workspace_id", workspaces.primary);
    const text = new Map(versions!.map((v) => [v.id, JSON.stringify(v.pages)]));
    const invented = fields!.filter((f) => f.quote && !text.get(f.version_id)?.includes(JSON.stringify(f.quote).slice(1, -1)));
    expect(invented.map((f) => f.key)).toEqual([]);
    expect(fields!.length).toBeGreaterThan(10);
  });

  test("date checks run over the seeded data", async () => {
    const { data, error } = await db.rpc("run_scheduled_checks", { p_workspace: workspaces.primary });
    expect(error).toBeNull();
    expect(data).toBeTruthy();
  });
});
