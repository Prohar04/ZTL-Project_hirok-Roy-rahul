import { describe, expect, test } from "vitest";

import { checklist, manualStatuses, prepareImport, requiredDocuments } from "@/lib/vendors/rules";

const config = {
  low: [],
  medium: ["dpa"],
  high: ["dpa", "soc2_report"],
  critical: ["dpa", "soc2_report", "continuity_plan"],
};

describe("onboarding checklist", () => {
  test("follows the tier, one tier stricter when cautious, and critical when the tier is unknown", () => {
    expect(requiredDocuments(config, "medium", "balanced")).toEqual(["dpa"]);
    expect(requiredDocuments(config, "medium", "cautious")).toEqual(config.high);
    expect(requiredDocuments(config, "critical", "cautious")).toEqual(config.critical);
    expect(requiredDocuments(config, null, "open")).toEqual(config.critical);
  });

  test("expired, rejected or unreviewed evidence does not count as received", () => {
    const states = checklist(
      ["a", "b", "c", "d"],
      [
        { type: "a", status: "valid", expires_at: "2026-12-26" },
        { type: "b", status: "valid", expires_at: "2026-12-25" },
        { type: "c", status: "pending_review", expires_at: null },
        { type: "d", status: "rejected", expires_at: null },
      ],
      "2026-12-26",
    ).map((item) => item.state);
    expect(states).toEqual(["received", "expired", "awaiting_review", "missing"]);
  });
});

describe("status buttons", () => {
  test("never offer approval, submission, screening or offboarding", () => {
    expect(manualStatuses("requested")).toEqual(["rejected"]);
    expect(manualStatuses("screening")).toEqual(["rejected"]);
    expect(manualStatuses("pending_approval")).toEqual(["in_assessment"]);
    expect(manualStatuses("in_assessment")).toEqual(["rejected", "collecting_information"]);
    expect(manualStatuses("active")).toEqual(["under_review", "suspended"]);
    expect(manualStatuses("offboarding")).toEqual(["active"]);
  });
});

describe("CSV import", () => {
  test("reports duplicates of existing vendors and of earlier rows, and ignores status", () => {
    const { accepted, rejected } = prepareImport(
      [
        { name: "New Co", website: "new.example", status: "approved" },
        { name: "New Company", website: "https://www.new.example" },
        { name: "Acme Ltd" },
        { name: "", website: "x.example" },
        { name: "Bad Value", annual_value: "-3" },
        { name: "Bad Money", currency: "zzz" },
        { name: "Big", annual_value: "1,200.50" },
      ],
      [{ id: "1", name: "Acme" }],
      "EUR",
    );
    expect(accepted.map((r) => [r.name, r.annual_value, r.currency])).toEqual([
      ["New Co", null, "EUR"],
      ["Big", 1200.5, "EUR"],
    ]);
    expect(accepted[0]).not.toHaveProperty("status");
    expect(rejected.map((r) => r.line)).toEqual([3, 4, 5, 6, 7]);
  });
});
