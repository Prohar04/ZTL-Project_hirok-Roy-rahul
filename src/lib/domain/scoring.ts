/**
 * The only risk formula: deterministic and versioned. A language model may propose factor values;
 * it never produces a score. Higher means riskier (0-100).
 */
export const FORMULA_VERSION = "weighted-v1";

export type Level = "low" | "medium" | "high" | "critical";
export type Factor = { key: string; label: string; domain: string; weight: number; unknown_value: number };
export type FactorValue = { factor_key: string; value: number; source: string; observed_at: string; expires_at: string | null; confidence: number | null };
export type Conditions = { confirmedSanctions: boolean; openCriticalFinding: boolean; override: { score: number; reason: string } | null };
export type BreakdownRow = {
  key: string; label: string; domain: string; weight: number; value: number; contribution: number;
  status: "known" | "expired" | "unknown"; source: string | null; observed_at: string | null;
};

export const levelOf = (score: number): Level => (score >= 75 ? "critical" : score >= 50 ? "high" : score >= 25 ? "medium" : "low");

export function computeScore(factors: Factor[], values: FactorValue[], conditions: Conditions, asOf: string) {
  const breakdown: BreakdownRow[] = [...factors]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((factor) => {
      const latest = values
        .filter((v) => v.factor_key === factor.key)
        .sort((a, b) => b.observed_at.localeCompare(a.observed_at))[0];
      const expired = Boolean(latest?.expires_at && latest.expires_at < asOf);
      const status = !latest ? "unknown" : expired ? "expired" : "known";
      // Missing or expired evidence is unknown: it takes the worse of the default and the last value.
      const value = status === "known" ? latest.value : Math.max(factor.unknown_value, latest?.value ?? 0);
      return {
        key: factor.key, label: factor.label, domain: factor.domain, weight: Number(factor.weight), value,
        contribution: 0, status, source: latest?.source ?? null, observed_at: latest?.observed_at ?? null,
      };
    });

  const totalWeight = breakdown.reduce((sum, row) => sum + row.weight, 0);
  for (const row of breakdown) row.contribution = totalWeight ? Math.round((row.value * row.weight * 100) / totalWeight) / 100 : 0;
  const weighted = totalWeight ? Math.round(breakdown.reduce((sum, row) => sum + row.value * row.weight, 0) / totalWeight) : 75;

  const floors = [
    conditions.confirmedSanctions ? { score: 90, reason: "Confirmed sanctions match" } : null,
    conditions.openCriticalFinding ? { score: 75, reason: "Open critical finding" } : null,
  ].filter((f) => f !== null);
  const floor = Math.max(0, ...floors.map((f) => f.score));
  const score = Math.min(100, Math.max(conditions.override?.score ?? weighted, floor));

  return { score, level: levelOf(score), weighted, floors, override: conditions.override, breakdown };
}

const sensitive = ["personal", "health", "payment", "financial", "credentials", "special_category"];

/** Inherent risk from what the vendor would touch, before any controls are considered. */
export function inherentRisk(input: { dataTypes: string[]; systemAccess: string[]; annualValue: number | null; singleSource?: boolean }) {
  let score = 10;
  score += Math.min(40, input.dataTypes.filter((t) => sensitive.includes(t)).length * 20);
  if (input.dataTypes.some((t) => !sensitive.includes(t) && t !== "none")) score += 5;
  if (input.systemAccess.includes("production")) score += 25;
  else if (input.systemAccess.includes("internal_network")) score += 18;
  else if (input.systemAccess.some((a) => a !== "none")) score += 8;
  const value = input.annualValue ?? 0;
  score += value >= 250_000 ? 15 : value >= 50_000 ? 8 : 0;
  if (input.singleSource) score += 10;
  score = Math.min(100, score);
  return { score, tier: levelOf(score) };
}

export const hasSensitiveData = (dataTypes: string[]) => dataTypes.some((t) => sensitive.includes(t));
