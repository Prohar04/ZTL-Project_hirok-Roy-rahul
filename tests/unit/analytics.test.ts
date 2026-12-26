import { describe, expect, test } from "vitest";

import { concentrationOf } from "@/lib/analytics/concentration";
import { contractVsActual, durationStats, onboardingDays, riskTrend } from "@/lib/analytics/operations";
import { compare, defaultRange, forecast, groupSpend, monthlySeries, previousRange, total } from "@/lib/analytics/spend";
import { scorecards } from "@/lib/analytics/suppliers";

const row = (period: string, amount: number, vendor_id = "a") => ({ vendor_id, department_id: null, category: "IT", period, amount });
const months = (year: number, count: number, amount: (i: number) => number) =>
  Array.from({ length: count }, (_, i) => row(`${year}-${String(i + 1).padStart(2, "0")}-01`, amount(i)));

describe("spend", () => {
  test("adds money in cents and groups with shares", () => {
    expect(total([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
    const groups = groupSpend([row("2026-01-01", 25, "a"), row("2026-01-01", 75, "b")], "vendor", new Map([["b", "Beta"]]));
    expect(groups[0]).toMatchObject({ key: "b", label: "Beta", amount: 75, share: 0.75 });
  });

  test("compares equal calendar periods and only when records cover the earlier one", () => {
    expect(defaultRange("2026-12-26")).toEqual({ from: "2026-01-01", to: "2026-12-26" });
    expect(previousRange({ from: "2026-04-01", to: "2026-06-30" })).toEqual({ from: "2026-01-01", to: "2026-03-31" });
    const rows = [row("2026-01-01", 100), row("2026-02-01", 150)];
    expect(compare(rows, { from: "2026-02-01", to: "2026-02-28" })).toEqual({ total: 150, previousTotal: 100, change: 0.5 });
    expect(compare(rows, { from: "2026-01-01", to: "2026-02-28" }).previousTotal).toBeNull();
    expect(compare(rows, { from: "2026-02-15", to: "2026-03-14" }).total).toBe(150);
    expect(monthlySeries(rows, { from: "2026-02-01", to: "2026-03-15" }).map((p) => p.actual)).toEqual([150, 0]);
  });

  test("forecasts only from six complete months, ignoring the open month", () => {
    expect(forecast(months(2026, 5, () => 100), "2026-06-15")).toBeNull();
    const result = forecast([...months(2026, 6, (i) => 100 + i * 10), row("2026-07-01", 9999)], "2026-07-15")!;
    expect(result.basedOn).toBe(6);
    expect(result.points.map((p) => [p.month, p.amount])).toEqual([["2026-07", 160], ["2026-08", 170], ["2026-09", 180]]);
  });
});

describe("concentration", () => {
  const vendors = [
    { id: "a", name: "A", tier: "high", single_source: true, status: "active" },
    { id: "b", name: "B", tier: "low", single_source: false, status: "active" },
    { id: "c", name: "C", tier: "low", single_source: true, status: "offboarded" },
  ];
  test("ranks spend, scores concentration and finds shared fourth parties", () => {
    const result = concentrationOf([{ vendor_id: "a", amount: 75 }, { vendor_id: "b", amount: 25 }], vendors, [
      { vendor_id: "a", related_name: "Cloudhost", relationship: "subprocessor" },
      { vendor_id: "b", related_name: "cloudhost ", relationship: "fourth_party" },
      { vendor_id: "c", related_name: "Cloudhost", relationship: "subprocessor" },
    ]);
    expect(result.hhi).toBe(6250);
    expect(result.singleSource.map((v) => v.vendorId)).toEqual(["a"]);
    expect(result.sharedProviders).toHaveLength(1);
    expect(result.sharedProviders[0].vendors.map((v) => v.id)).toEqual(["a", "b"]);
  });
});

describe("operations", () => {
  test("risk trend uses each vendor's latest score at month end", () => {
    const trend = riskTrend([
      { vendor_id: "a", score: 20, computed_at: "2026-01-05T00:00:00Z" },
      { vendor_id: "a", score: 60, computed_at: "2026-02-05T00:00:00Z" },
      { vendor_id: "b", score: 40, computed_at: "2026-02-28T12:00:00Z" },
    ], ["2025-12", "2026-01", "2026-02", "2026-03"]);
    expect(trend.map((p) => [p.month, p.average, p.vendors])).toEqual([["2026-01", 20, 1], ["2026-02", 50, 2], ["2026-03", 50, 2]]);
  });

  test("cycle times exclude vendors without both ends", () => {
    const at = (vendor_id: string, to_status: string, day: string, from_status: string | null = null) => ({ vendor_id, from_status, to_status, created_at: `${day}T00:00:00Z` });
    const days = onboardingDays([at("a", "requested", "2026-01-01"), at("a", "approved", "2026-01-11"), at("b", "active", "2026-01-11")], { from: "2026-01-01", to: "2026-12-31" });
    expect(days).toEqual([{ vendorId: "a", days: 10 }]);
    expect(durationStats([10, 20, 60])).toEqual({ count: 3, average: 30, median: 20 });
    expect(durationStats([])).toEqual({ count: 0, average: null, median: null });
  });

  test("annual contract value is prorated over the months both records cover", () => {
    const [result] = contractVsActual(
      [{ vendor_id: "a", status: "active", base_value: 1200, effective_date: "2026-01-01", end_date: "2028-12-31" }],
      months(2026, 4, () => 150), "2026-04-10");
    expect(result).toEqual({ vendorId: "a", expected: 300, actual: 450, variance: 150, months: 3 });
  });

  test("scorecards keep unmeasured values null", () => {
    const [a, b] = scorecards(["a", "b"],
      [{ vendor_id: "a", period: "2026-01-01", quality: 4, delivery: 3, support: 5 }],
      [{ vendor_id: "a", period: "2026-01-01", breached: true }, { vendor_id: "a", period: "2026-02-01", breached: false }],
      [{ vendor_id: "a", occurred_on: "2025-01-01", status: "open" }], { from: "2026-01-01", to: "2026-12-31" });
    expect(a).toMatchObject({ quality: 4, slaMet: 50, slaBreaches: 1, incidents: 0, openIncidents: 1 });
    expect(b).toMatchObject({ quality: null, slaMet: null, reviews: 0 });
  });
});
