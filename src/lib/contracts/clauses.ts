import "server-only";

import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";
import { createTask } from "@/lib/workflow/events";
import type { Tables } from "@/types/database";

import { precedence } from "./effective";
import { comparePlaybook } from "./playbook";
import type { FoundObligation } from "./types";

type ModelClause = { clause_type: string; assessment: "preferred" | "acceptable" | "unacceptable"; page: number; quote: string; explanation: string };

/** Re-runs the playbook comparison. A person's accept or resolve stays unless the wording changed. */
export async function analyzeClauses(ctx: Ctx, contractId: string, model?: { versionId: string; clauses: ModelClause[] }) {
  const db = ctx.sys({ actor: "ai" });
  const ws = ctx.workspace.id;
  const versions = precedence(await must(db.from("contract_versions").select("*").eq("contract_id", contractId).eq("workspace_id", ws))).reverse();
  const documents = versions.map((v) => (v.pages ?? []) as string[]).filter((pages) => pages.length);
  if (!documents.length) return;
  const playbook = await must(db.from("clause_playbooks").select("*").eq("workspace_id", ws).order("clause_type"));
  const overrides = model && versions[0]?.id === model.versionId ? model.clauses : [];
  const results = comparePlaybook(playbook, documents).map((result) => {
    const said = overrides.find((c) => c.clause_type === result.clause_type);
    // A flagged playbook phrase outranks the model, so wording in the document cannot talk it round.
    if (!said || result.assessment === "unacceptable") return result;
    return { ...result, assessment: said.assessment, quote: said.quote, page: said.page, explanation: said.explanation.slice(0, 1000) };
  });

  const existing = await must(db.from("contract_clauses").select("*").eq("contract_id", contractId).eq("workspace_id", ws));
  const rows = results
    .filter((r) => {
      const old = existing.find((c) => c.clause_type === r.clause_type);
      return !old || old.status === "open" || old.quote !== r.quote || old.assessment !== r.assessment;
    })
    .map((r) => ({ ...r, workspace_id: ws, contract_id: contractId, status: "open" }));
  if (rows.length) await must(db.from("contract_clauses").upsert(rows, { onConflict: "contract_id,clause_type" }));

  const gone = existing.filter((c) => c.status === "open" && !results.some((r) => r.clause_type === c.clause_type)).map((c) => c.id);
  if (gone.length) await must(db.from("contract_clauses").delete().in("id", gone).eq("workspace_id", ws));
}

const key = (quote: string | null) => (quote ?? "").replace(/\s+/g, " ").toLowerCase();

/** New obligations become owned tasks. Matching on the quote makes a re-run add nothing. */
export async function saveObligations(ctx: Ctx, contract: Tables<"contracts">, found: FoundObligation[]) {
  const db = ctx.sys({ actor: "ai" });
  const ws = ctx.workspace.id;
  const existing = await must(db.from("obligations").select("quote").eq("contract_id", contract.id).eq("workspace_id", ws));
  const seen = new Set(existing.map((o) => key(o.quote)));
  const fresh = found.filter((o) => !seen.has(key(o.quote)) && seen.add(key(o.quote)));
  if (!fresh.length) return;
  const owner = contract.owner_id ?? ctx.staff.id;
  const rows = await must(db.from("obligations").insert(
    fresh.map((o) => ({
      workspace_id: ws, contract_id: contract.id, vendor_id: contract.vendor_id, title: o.title.slice(0, 200), party: o.party,
      due_date: o.due_date, recurrence: o.recurrence, page: o.page, quote: o.quote, owner_id: owner,
    })),
  ).select("*"));
  for (const row of rows) await obligationTask(ctx, row);
}

export async function obligationTask(ctx: Ctx, obligation: Tables<"obligations">) {
  await createTask(ctx, {
    title: `Obligation: ${obligation.title}`,
    vendor_id: obligation.vendor_id,
    assignee_id: obligation.owner_id,
    link: `/app/contracts/${obligation.contract_id}`,
    source: "ai",
    dedupe_key: `obligation:${obligation.id}`,
    dueInDays: 30,
    ...(obligation.due_date ? { due_date: obligation.due_date } : {}),
  });
}
