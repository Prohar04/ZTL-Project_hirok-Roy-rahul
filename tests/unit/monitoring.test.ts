import { describe, expect, it } from "vitest";

import { factorImpact, matchVendor, normalise, sign, verifySignature } from "@/lib/monitoring/events";
import { ruleSchema } from "@/lib/monitoring/rules";
import { eventTypes, scenarios } from "@/lib/monitoring/scenarios";

const raw = { eventId: " ev-1 ", type: "BREACH", severity: "Critical", title: "Breach", vendorName: "Acme Cloud Ltd" };
const vendors = [
  { id: "a", name: "Acme Cloud", domain: "acme.example" },
  { id: "b", name: "Beacon Payroll", domain: "beacon.example" },
];

describe("event normalisation", () => {
  it("trims, lower-cases and fills the optional fields", () => {
    expect(normalise(raw)).toMatchObject({ eventId: "ev-1", type: "breach", severity: "critical", provider: "webhook", detail: null, vendorDomain: null });
  });

  it("rejects a payload without an event id or with an unknown type", () => {
    expect(() => normalise({ ...raw, eventId: "" })).toThrow();
    expect(() => normalise({ ...raw, type: "gossip" })).toThrow();
  });

  it("accepts every preloaded scenario", () => {
    for (const scenario of scenarios) expect(normalise({ ...scenario, eventId: scenario.id, vendorName: "Acme Cloud" }, "simulator").type).toBe(scenario.type);
    expect(eventTypes).toHaveLength(8);
  });
});

describe("webhook signature", () => {
  it("accepts only the HMAC of the exact body", () => {
    const signature = sign("{}", "secret");
    expect(verifySignature("{}", signature, "secret")).toBe(true);
    expect(verifySignature("{ }", signature, "secret")).toBe(false);
    expect(verifySignature("{}", signature, "other")).toBe(false);
    expect(verifySignature("{}", null, "secret")).toBe(false);
  });
});

describe("vendor matching", () => {
  const match = (vendorName: string, vendorDomain: string | null = null) => matchVendor({ vendorName, vendorDomain }, vendors);

  it("confirms an exact domain or name", () => {
    expect(match("Someone", "https://www.acme.example/x")).toMatchObject({ vendorId: "a", status: "confirmed" });
    expect(match("Beacon Payroll Ltd")).toMatchObject({ vendorId: "b", status: "confirmed" });
  });

  it("leaves a resemblance for a person and reports no match otherwise", () => {
    expect(match("Acme Cloud Storage Group")).toMatchObject({ vendorId: "a", status: "possible" });
    expect(match("Nimbus Freight")).toMatchObject({ vendorId: null, status: "unmatched" });
  });
});

describe("impact and rules", () => {
  it("raises factors for a breach but never for an unconfirmed sanctions hit", () => {
    expect(factorImpact("breach", "critical")).toEqual([{ factor: "incident_history", value: 95 }, { factor: "security_controls", value: 95 }]);
    expect(factorImpact("sanctions_hit", "critical")).toEqual([]);
  });

  it("keeps automation conditions to the trigger's own fields", () => {
    const rule = { name: "Rule", trigger: "monitoring_event", action: "notify", action_title: "Look", action_role: "owner", enabled: true };
    expect(ruleSchema.safeParse({ ...rule, condition_field: "severity", condition_value: "critical" }).success).toBe(true);
    expect(ruleSchema.safeParse({ ...rule, condition_field: "tier", condition_value: "critical" }).success).toBe(false);
    expect(ruleSchema.safeParse({ ...rule, condition_field: "severity" }).success).toBe(false);
    expect(ruleSchema.parse(rule).condition_field).toBeNull();
  });
});
