import "server-only";

import { z } from "zod";

import { generateStructured, untrusted } from "@/lib/ai/provider";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addMonths, today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";
import { openApproval } from "@/lib/workflow/approvals";
import type { Json } from "@/types/database";

export const decisions = ["renew", "renegotiate", "replace", "exit"] as const;
export type Decision = (typeof decisions)[number];
/** The shape of `renewals.review_pack`, shared with the seed. */
export type StoredPack = { generatedAt?: string; generatedBy?: string; recommendation?: { action: string; rationale: string; points?: string[] } };

/** Everything a reviewer weighs before a renewal. Read as the acting role, so restricted parts come back empty. */
export async function reviewPack(ctx: Ctx, renewalId: string) {
  const db = ctx.db;
  const ws = ctx.workspace.id;
  const renewal = await must(db.from("renewals").select("*, contract:contracts!inner(*), vendor:vendors!inner(*)").eq("id", renewalId).eq("workspace_id", ws).single());
  const vendorId = renewal.vendor_id;
  const since = addMonths(today(ctx.workspace.timezone), -12);
  const [spend, reviews, sla, incidents, scores, findings, obligations, clauses, alternatives, quotes, pending] = await Promise.all([
    must(db.from("spend_records").select("period, amount").eq("workspace_id", ws).eq("vendor_id", vendorId).gte("period", since).order("period")),
    must(db.from("performance_reviews").select("*").eq("workspace_id", ws).eq("vendor_id", vendorId).order("period", { ascending: false }).limit(8)),
    must(db.from("sla_metrics").select("*").eq("workspace_id", ws).eq("vendor_id", vendorId).order("period", { ascending: false }).limit(12)),
    must(db.from("incidents").select("*").eq("workspace_id", ws).eq("vendor_id", vendorId).order("occurred_on", { ascending: false }).limit(8)),
    must(db.from("risk_scores").select("score, level, reason, computed_at").eq("workspace_id", ws).eq("vendor_id", vendorId).order("computed_at", { ascending: false }).limit(6)),
    must(db.from("findings").select("id, title, severity, status").eq("workspace_id", ws).eq("vendor_id", vendorId).in("status", ["open", "remediation", "accepted"])),
    must(db.from("obligations").select("id, title, party, due_date, status").eq("workspace_id", ws).eq("contract_id", renewal.contract_id).eq("status", "open")),
    must(db.from("contract_clauses").select("title, assessment, status").eq("workspace_id", ws).eq("contract_id", renewal.contract_id).in("assessment", ["unacceptable", "missing"]).eq("status", "open")),
    must(db.from("vendors").select("id, name, tier, status").eq("workspace_id", ws).eq("category", renewal.vendor.category).neq("id", vendorId).in("status", ["approved", "approved_with_conditions", "active"]).limit(5)),
    must(db.from("quotes").select("*").eq("workspace_id", ws).eq("vendor_id", vendorId).limit(5)),
    must(db.from("approval_requests").select("id").eq("workspace_id", ws).eq("subject_type", "renewal_decision").eq("subject_id", renewalId).eq("status", "pending").limit(1)),
  ]);
  return { renewal, spend, reviews, sla, incidents, scores, findings, obligations, clauses, alternatives, quotes, pending: pending.length > 0 };
}
export type ReviewPack = Awaited<ReturnType<typeof reviewPack>>;

function ruleRecommendation(pack: ReviewPack) {
  const points: string[] = [];
  const [latest, previous] = pack.scores;
  const rating = pack.reviews.length ? pack.reviews.reduce((sum, r) => sum + (r.quality + r.delivery + r.support) / 3, 0) / pack.reviews.length : null;
  const breaches = pack.sla.filter((m) => m.breached).length;
  const serious = pack.findings.filter((f) => f.status !== "accepted" && (f.severity === "high" || f.severity === "critical")).length;
  const spent = pack.spend.reduce((sum, s) => sum + Number(s.amount), 0);
  const contractValue = Number(pack.renewal.contract.base_value ?? 0);
  if (latest) points.push(`Risk score ${latest.score} (${latest.level})${previous ? `, previously ${previous.score}` : ""}.`);
  if (rating !== null) points.push(`Average performance rating ${rating.toFixed(1)} of 5.`);
  if (breaches) points.push(`${breaches} service level breaches in the recorded periods.`);
  if (serious) points.push(`${serious} open high or critical findings.`);
  if (pack.clauses.length) points.push(`Contract gaps: ${pack.clauses.map((c) => `${c.title} (${c.assessment})`).join(", ")}.`);
  if (contractValue && spent > contractValue * 1.1) points.push("Spend over the last 12 months is above the contract value.");
  if (pack.alternatives.length) points.push(`Approved alternatives in the category: ${pack.alternatives.map((a) => a.name).join(", ")}.`);

  const overSpend = contractValue > 0 && spent > contractValue * 1.1;
  const decision: Decision =
    pack.renewal.vendor.status === "offboarding" || pack.renewal.vendor.status === "suspended" ? "exit"
    : (rating !== null && rating < 2.5) || (latest?.level === "critical" && breaches > 0) ? "replace"
    : serious || breaches > 1 || pack.clauses.length || overSpend || latest?.level === "high" || latest?.level === "critical" ? "renegotiate"
    : "renew";
  const rationale = points.length ? `Rule-based recommendation from the recorded facts: ${decision}.` : "Too little is recorded to weigh alternatives; renew is only the default.";
  return { decision, rationale, points };
}

/** Stores a recommendation. It never records a decision, and holds no spend figures: legal reviewers can read it. */
export async function recommendRenewal(ctx: Ctx, renewalId: string) {
  const pack = await reviewPack(ctx, renewalId);
  const rules = ruleRecommendation(pack);
  const { data, provider } = await generateStructured(ctx, {
    agent: "analytics",
    kind: "renewal_recommendation",
    schema: z.object({ decision: z.enum(decisions), rationale: z.string(), points: z.array(z.string()) }),
    system: "Recommend renew, renegotiate, replace or exit for this contract renewal. Use only the listed facts. Do not state amounts of money. A person decides; you advise.",
    prompt: untrusted("renewal facts", [`Vendor: ${pack.renewal.vendor.name}`, `Contract: ${pack.renewal.contract.title}`, ...rules.points].join("\n")),
    rules: () => rules,
    input: { renewalId },
  });
  const stored: StoredPack = {
    generatedAt: new Date().toISOString(),
    generatedBy: provider,
    recommendation: { action: data.decision, rationale: data.rationale.slice(0, 1500), points: data.points.slice(0, 10) },
  };
  await must(ctx.sys({ actor: "ai" }).from("renewals").update({ review_pack: stored as Json }).eq("id", renewalId).eq("workspace_id", ctx.workspace.id));
}

/** Records the proposed decision and sends it for approval. It takes effect only when someone else approves. */
export async function decideRenewal(ctx: Ctx, renewalId: string, decision: Decision, reason: string) {
  const db = ctx.sys({ reason });
  const ws = ctx.workspace.id;
  const renewal = await must(db.from("renewals").select("*, contract:contracts!inner(title, base_value), vendor:vendors!inner(tier, data_types, name)").eq("id", renewalId).eq("workspace_id", ws).single());
  if (renewal.stage === "decided") throw new ApiError(409, "decided", "This renewal already has an approved decision.");
  const pending = await must(db.from("approval_requests").select("id").eq("workspace_id", ws).eq("subject_type", "renewal_decision").eq("subject_id", renewalId).eq("status", "pending").limit(1));
  if (pending.length) throw new ApiError(409, "pending", "A decision is already waiting for approval.");
  await must(db.from("renewals").update({ decision, decision_reason: reason, stage: "in_review" }).eq("id", renewalId).eq("workspace_id", ws));
  await openApproval(ctx, {
    subject: "renewal_decision",
    subjectId: renewalId,
    title: `${decision.charAt(0).toUpperCase()}${decision.slice(1)}: ${renewal.contract.title}`,
    vendorId: renewal.vendor_id,
    tier: renewal.vendor.tier,
    amount: renewal.contract.base_value === null ? null : Number(renewal.contract.base_value),
    sensitive: renewal.vendor.data_types.length > 0,
  });
  await must(db.from("tasks").update({ status: "done" }).eq("workspace_id", ws).eq("dedupe_key", `renewal:${renewalId}`).eq("status", "open"));
}
