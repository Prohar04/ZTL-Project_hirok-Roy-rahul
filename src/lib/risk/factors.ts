import "server-only";

import { z } from "zod";

import { getFinancialSignals } from "@/lib/adapters/company-data";
import { generateStructured, untrusted } from "@/lib/ai/provider";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { factorKeys } from "@/lib/domain/factors";
import { openApproval } from "@/lib/workflow/approvals";
import type { Ctx } from "@/lib/tenancy/context";

import { evidencePages } from "./documents";
import { ruleProposals } from "./pure";
import { rescoreVendor } from "./rescore";

const vendorOf = (ctx: Ctx, id: string) => must(ctx.sys().from("vendors").select("id, name, single_source").eq("id", id).eq("workspace_id", ctx.workspace.id).single());

/** A person's own assessed value: accepted as entered. */
export async function addFactor(ctx: Ctx, vendorId: string, input: { factor_key: string; value: number; source: string; expires_at?: string | null }) {
  await vendorOf(ctx, vendorId);
  await must(ctx.sys().from("risk_factor_values").insert({ ...input, workspace_id: ctx.workspace.id, vendor_id: vendorId, proposed_by: "human", status: "accepted", confidence: 1 }));
  await rescoreVendor(ctx, vendorId, `Reviewer set ${input.factor_key.replaceAll("_", " ")}`);
}

const suggested = z.object({
  values: z.array(z.object({ factor_key: z.enum(factorKeys), value: z.number().int().min(0).max(100), confidence: z.number(), documentId: z.string().nullable(), source: z.string() })),
});

/** AI (or rules) proposes factor values from what is on file. Nothing counts until a reviewer accepts it. */
export async function suggestFactors(ctx: Ctx, vendorId: string) {
  const vendor = await vendorOf(ctx, vendorId);
  const db = ctx.sys({ actor: "ai" });
  const [documents, incidents, current] = await Promise.all([
    evidencePages(ctx, vendorId),
    must(db.from("incidents").select("id").eq("vendor_id", vendorId).eq("status", "open")),
    must(db.from("risk_factor_values").select("factor_key, value, status, observed_at").eq("vendor_id", vendorId).in("status", ["accepted", "proposed"]).order("observed_at", { ascending: false })),
  ]);
  const rules = () => ({ values: ruleProposals({ documents, openIncidents: incidents.length, singleSource: vendor.single_source, financialSignal: getFinancialSignals(vendor.name) }) });
  const { data, provider } = await generateStructured(ctx, {
    agent: "assessment", kind: "factor_proposal", schema: suggested, input: { vendorId },
    system:
      `Propose risk factor values from 0 (lowest risk) to 100 (highest) for these keys only: ${factorKeys.join(", ")}. ` +
      "Propose only what the data supports. `source` names the document and what in it supports the value.",
    prompt:
      `Vendor open incidents: ${incidents.length}. Single source: ${vendor.single_source}.\n` +
      documents.flatMap((d) => d.pages.map((text, i) => untrusted(`documentId=${d.documentId} ${d.type} page=${i + 1}`, text))).join("\n"),
    rules,
  });

  const seen = new Set<string>();
  const rows = data.values.flatMap((v) => {
    // The newest accepted value: proposing it again would change nothing.
    const latest = current.find((c) => c.factor_key === v.factor_key && c.status === "accepted");
    if (seen.has(v.factor_key) || latest?.value === v.value || current.some((c) => c.factor_key === v.factor_key && c.status === "proposed")) return [];
    seen.add(v.factor_key);
    return [{
      workspace_id: ctx.workspace.id, vendor_id: vendorId, factor_key: v.factor_key, value: v.value,
      confidence: Math.min(1, Math.max(0, v.confidence)), source: v.source.slice(0, 200),
      evidence_id: documents.find((d) => d.documentId === v.documentId)?.documentId ?? null,
      proposed_by: provider === "model" ? "ai" : "rules", status: "proposed",
    }];
  });
  if (rows.length) await must(db.from("risk_factor_values").insert(rows));
  return { proposed: rows.length, provider };
}

export async function reviewFactor(ctx: Ctx, id: string, accept: boolean) {
  // The status filter makes a second click a no-op; observed_at is when a person accepted it.
  const rows = await must(
    ctx.sys().from("risk_factor_values").update(accept ? { status: "accepted", observed_at: new Date().toISOString() } : { status: "rejected" })
      .eq("id", id).eq("workspace_id", ctx.workspace.id).eq("status", "proposed").select("vendor_id, factor_key"),
  );
  if (!rows[0]) throw new ApiError(409, "already_reviewed", "This proposal was already reviewed.");
  if (accept) await rescoreVendor(ctx, rows[0].vendor_id, `Reviewer accepted ${rows[0].factor_key.replaceAll("_", " ")}`);
}

export async function requestOverride(ctx: Ctx, input: { vendorId: string; score: number; reason: string; expiresAt: string }) {
  if (input.expiresAt <= today(ctx.workspace.timezone)) throw new ApiError(400, "past_date", "An override must expire in the future.");
  const vendor = await vendorOf(ctx, input.vendorId);
  const db = ctx.sys({ reason: input.reason });
  const pending = await must(db.from("score_overrides").select("id").eq("vendor_id", vendor.id).eq("status", "requested").limit(1));
  if (pending.length) throw new ApiError(409, "duplicate", "An override is already waiting for approval.");
  const row = await must(db.from("score_overrides").insert({
    workspace_id: ctx.workspace.id, vendor_id: vendor.id, score: input.score, reason: input.reason, requested_by: ctx.staff.id, expires_at: input.expiresAt,
  }).select("id").single());
  await openApproval(ctx, { subject: "score_override", subjectId: row.id, title: `Override ${vendor.name}'s score to ${input.score}`, vendorId: vendor.id });
}
