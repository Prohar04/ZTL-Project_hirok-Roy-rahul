import "server-only";

import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { computeScore, FORMULA_VERSION } from "@/lib/domain/scoring";
import type { Ctx } from "@/lib/tenancy/context";
import type { Json } from "@/types/database";

/** Loads everything the formula needs, so scores and what-if simulations share one path. */
export async function scoreInputs(ctx: Ctx, vendorId: string) {
  const db = ctx.sys();
  const asOf = today(ctx.workspace.timezone);
  const model = await must(db.from("risk_models").select("*, factors:risk_model_factors(*)").eq("workspace_id", ctx.workspace.id).eq("active", true).single());
  const [values, sanctions, critical, override] = await Promise.all([
    must(db.from("risk_factor_values").select("factor_key, value, source, observed_at, expires_at, confidence").eq("vendor_id", vendorId).eq("status", "accepted")),
    must(db.from("screening_matches").select("id").eq("vendor_id", vendorId).eq("status", "confirmed").limit(1)),
    must(db.from("findings").select("id").eq("vendor_id", vendorId).eq("severity", "critical").in("status", ["open", "remediation"]).limit(1)),
    must(db.from("score_overrides").select("score, reason").eq("vendor_id", vendorId).eq("status", "approved").gte("expires_at", asOf).order("created_at", { ascending: false }).limit(1)),
  ]);
  return {
    model,
    asOf,
    values,
    conditions: { confirmedSanctions: sanctions.length > 0, openCriticalFinding: critical.length > 0, override: override[0] ?? null },
  };
}

/** Recomputes a vendor's score and appends a history row when anything changed. */
export async function rescoreVendor(ctx: Ctx, vendorId: string, reason: string) {
  const { model, values, conditions, asOf } = await scoreInputs(ctx, vendorId);
  const result = computeScore(model.factors, values, conditions, asOf);
  const db = ctx.sys({ actor: "system", reason });
  const previous = await must(db.from("risk_scores").select("score, breakdown, model_version").eq("vendor_id", vendorId).order("computed_at", { ascending: false }).limit(1));
  const last = previous[0];
  const same =
    last && last.score === result.score && last.model_version === model.version &&
    JSON.stringify((last.breakdown as { key: string; value: number; status: string }[]).map((r) => [r.key, r.value, r.status])) ===
      JSON.stringify(result.breakdown.map((r) => [r.key, r.value, r.status]));
  if (!same) {
    await must(db.from("risk_scores").insert({
      workspace_id: ctx.workspace.id, vendor_id: vendorId, model_id: model.id, model_version: model.version,
      score: result.score, level: result.level, previous_score: last?.score ?? null, reason,
      inputs: { formula: FORMULA_VERSION, as_of: asOf, values, conditions, factors: model.factors } as unknown as NonNullable<Json>,
      breakdown: result.breakdown as unknown as NonNullable<Json>,
    }));
  }
  await must(db.from("vendors").update({ needs_rescore: false }).eq("id", vendorId));
  return { ...result, previous: last?.score ?? null, changed: !same };
}
