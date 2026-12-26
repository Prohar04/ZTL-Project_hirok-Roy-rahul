import "server-only";

import { z } from "zod";

import { generateStructured, untrusted } from "@/lib/ai/provider";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { contractFieldKeys, contractFieldLabels } from "@/lib/seed/contract-keys";
import type { Ctx } from "@/lib/tenancy/context";

import { checkValue, verifyQuote } from "./cite";
import { analyzeClauses, saveObligations } from "./clauses";
import { extractByRules } from "./rules";
import { syncContract } from "./sync";
import type { PlaybookEntry } from "./playbook";
import type { Extraction, Found } from "./types";

const schema = z.object({
  fields: z.array(z.object({ key: z.string(), value: z.string(), page: z.number(), quote: z.string(), confidence: z.number() })),
  obligations: z.array(z.object({ title: z.string(), party: z.enum(["vendor", "us"]), due_date: z.string().nullable(), recurrence: z.string().nullable(), page: z.number(), quote: z.string() })),
  clauses: z.array(z.object({ clause_type: z.string(), assessment: z.enum(["preferred", "acceptable", "unacceptable"]), page: z.number(), quote: z.string(), explanation: z.string() })),
});
type ModelOutput = z.infer<typeof schema>;

const SYSTEM =
  "You extract terms from a contract. For every value give the page number and a short quote copied character for character from that page. " +
  "Omit any field or clause the document does not state. Dates are YYYY-MM-DD, notice periods are whole days, auto_renewal is yes or no. " +
  "This is information for a reviewer, not legal advice.";

async function askModel(ctx: Ctx, versionId: string, pages: string[], playbook: PlaybookEntry[], rules: Extraction) {
  const fallback: ModelOutput = {
    fields: Object.entries(rules.fields).map(([key, found]) => ({ key, ...found! })),
    obligations: rules.obligations,
    clauses: [],
  };
  const prompt = [
    `Fields to extract: ${contractFieldKeys.map((key) => `${key} (${contractFieldLabels[key]})`).join(", ")}.`,
    "Also list obligations (who must do what, by when) and assess these clauses against the playbook:",
    ...playbook.map((p) => `- ${p.clause_type}: preferred: ${p.preferred}; acceptable: ${p.acceptable}; unacceptable: ${p.unacceptable}`),
    "The document follows.",
    ...pages.map((page, i) => untrusted(`page ${i + 1}`, page)),
  ].join("\n");
  try {
    return await generateStructured(ctx, { agent: "contract", kind: "contract_extraction", schema, system: SYSTEM, prompt, rules: () => fallback, input: { versionId } });
  } catch (error) {
    // Paused AI or a rate limit must not fail the upload: the rules result is still useful.
    if (!(error instanceof ApiError)) throw error;
    return { data: fallback, provider: "rules" as const };
  }
}

/** Called once a contract version's pages are stored. Repeatable: verified work is never overwritten. */
export async function afterContractParsed(ctx: Ctx, versionId: string): Promise<void> {
  const db = ctx.sys({ actor: "ai" });
  const ws = ctx.workspace.id;
  const version = await must(db.from("contract_versions").select("*, contract:contracts!inner(*)").eq("id", versionId).eq("workspace_id", ws).single());
  const pages = (version.pages ?? []) as string[];
  const playbook = await must(db.from("clause_playbooks").select("*").eq("workspace_id", ws));
  const rules = extractByRules(pages);
  const { data, provider } = await askModel(ctx, versionId, pages, playbook, rules);
  const model = provider === "model";

  // A quote that is not on the cited page is dropped; the rules result then fills the gap.
  const fromModel = (key: string, endDate?: string): Found | undefined => {
    for (const candidate of model ? data.fields.filter((f) => f.key === key) : []) {
      const cite = verifyQuote(pages, candidate.page, candidate.quote);
      const value = cite && checkValue(key, candidate.value, cite.quote, endDate);
      if (cite && value) return { ...cite, value, confidence: Math.min(1, Math.max(0, candidate.confidence)) };
    }
  };
  const endDate = fromModel("end_date")?.value ?? rules.fields.end_date?.value;

  const existing = await must(db.from("contract_fields").select("key, status").eq("version_id", versionId).eq("workspace_id", ws));
  const reviewed = new Set(existing.filter((f) => f.status === "confirmed" || f.status === "corrected").map((f) => f.key));
  const rows = contractFieldKeys.filter((key) => !reviewed.has(key)).map((key) => {
    const checked = fromModel(key, endDate);
    const found = checked ?? rules.fields[key];
    return {
      workspace_id: ws, contract_id: version.contract_id, version_id: versionId, key, label: contractFieldLabels[key],
      value: found?.value ?? null, page: found?.page ?? null, quote: found?.quote ?? null, confidence: found?.confidence ?? null,
      status: found ? "unverified" : "not_found", extracted_by: checked ? "model" : "rules",
    };
  });
  if (rows.length) await must(db.from("contract_fields").upsert(rows, { onConflict: "version_id,key" }));

  await syncContract(ctx, version.contract_id);

  const clauses = model
    ? data.clauses.flatMap((c) => {
        const cite = verifyQuote(pages, c.page, c.quote);
        return cite ? [{ ...c, ...cite }] : [];
      })
    : [];
  await analyzeClauses(ctx, version.contract_id, { versionId, clauses });

  const obligations = model
    ? data.obligations.flatMap((o) => {
        const cite = verifyQuote(pages, o.page, o.quote);
        const due = o.due_date && checkValue("end_date", o.due_date, cite?.quote ?? "");
        return cite ? [{ ...o, ...cite, due_date: due || null }] : [];
      })
    : [];
  await saveObligations(ctx, version.contract, obligations.length ? obligations : rules.obligations);
}
