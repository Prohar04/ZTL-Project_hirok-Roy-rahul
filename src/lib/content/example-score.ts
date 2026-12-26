import { computeScore, type Factor, type FactorValue } from "@/lib/domain/scoring";

/** Illustrative inputs for the landing page and /audit. Real weights come from the workspace's risk model. */
const AS_OF = "2026-12-26";

const rows: [key: string, label: string, weight: number, value: number][] = [
  ["security_controls", "Security controls", 20, 30],
  ["incident_history", "Incident history", 10, 20],
  ["privacy_controls", "Privacy controls", 15, 35],
  ["financial_health", "Financial health", 12, 25],
  ["operational_resilience", "Resilience", 12, 40],
  ["compliance_posture", "Compliance", 12, 30],
  ["sanctions_reputation", "Sanctions and reputation", 9, 10],
  ["esg_practices", "ESG practices", 4, 45],
  ["concentration", "Concentration", 6, 55],
];

export const scenarios = [
  { key: "expired", label: "The security report has expired" },
  { key: "finding", label: "A critical finding is open" },
  { key: "sanctions", label: "A sanctions match is confirmed" },
] as const;
export type ScenarioKey = (typeof scenarios)[number]["key"];

const factors: Factor[] = rows.map(([key, label, weight]) => ({
  key,
  label,
  weight,
  domain: key,
  unknown_value: 75,
}));

export function exampleScore(active: readonly ScenarioKey[]) {
  const values: FactorValue[] = rows.map(([key, , , value]) => ({
    factor_key: key,
    value,
    source: "Example",
    observed_at: AS_OF,
    expires_at: key === "security_controls" && active.includes("expired") ? "2026-11-30" : null,
    confidence: 1,
  }));
  return computeScore(
    factors,
    values,
    {
      confirmedSanctions: active.includes("sanctions"),
      openCriticalFinding: active.includes("finding"),
      override: null,
    },
    AS_OF,
  );
}
