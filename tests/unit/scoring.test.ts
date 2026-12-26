import { describe, expect, it } from "vitest";

import { computeScore, type Conditions, type Factor, type FactorValue } from "@/lib/domain/scoring";

const factors: Factor[] = [
  { key: "security_controls", label: "Security", domain: "security", weight: 60, unknown_value: 70 },
  { key: "incident_history", label: "Incidents", domain: "security", weight: 40, unknown_value: 50 },
];
const none: Conditions = { confirmedSanctions: false, openCriticalFinding: false, override: null };
const value = (factor_key: string, v: number, extra: Partial<FactorValue> = {}): FactorValue => ({
  factor_key, value: v, source: "test", observed_at: "2026-01-01", expires_at: null, confidence: 1, ...extra,
});
const known = [value("security_controls", 20), value("incident_history", 10)];
const score = (values: FactorValue[], conditions = none) => computeScore(factors, values, conditions, "2026-12-26");

describe("risk score", () => {
  it("is reproducible whatever order the inputs arrive in", () => {
    expect(computeScore([...factors].reverse(), [...known].reverse(), none, "2026-12-26")).toEqual(score(known));
    expect(score(known).score).toBe(16);
  });

  it("never lowers risk when evidence is missing or expired", () => {
    expect(score([value("incident_history", 10)]).score).toBeGreaterThan(score(known).score);
    const expired = score([value("security_controls", 0, { expires_at: "2026-01-01" }), known[1]]);
    expect(expired.breakdown.find((r) => r.key === "security_controls")).toMatchObject({ status: "expired", value: 70 });
    // An expired bad value stays bad.
    expect(score([value("security_controls", 95, { expires_at: "2026-01-01" }), known[1]]).breakdown[1].value).toBe(95);
  });

  it("applies the floors for confirmed sanctions and open critical findings", () => {
    expect(score(known, { ...none, confirmedSanctions: true }).score).toBe(90);
    expect(score(known, { ...none, openCriticalFinding: true }).score).toBe(75);
  });

  it("uses an approved override but never below a floor", () => {
    const override = { score: 40, reason: "Compensating control" };
    expect(score(known, { ...none, override }).score).toBe(40);
    expect(score(known, { ...none, override, confirmedSanctions: true }).score).toBe(90);
  });
});
