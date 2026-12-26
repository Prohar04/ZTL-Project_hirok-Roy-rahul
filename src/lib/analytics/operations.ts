import { addDays, addMonths, daysBetween } from "@/lib/domain/dates";

import { firstOfMonth, monthOf, monthsBetween, total, type SpendRow } from "./spend";

export type ScoreRow = { vendor_id: string; score: number; computed_at: string };

/** Each vendor's latest score as it stood at the end of each month, averaged. Months with no score are left out. */
export function riskTrend(scores: ScoreRow[], months: string[]) {
  const ordered = [...scores].sort((a, b) => a.computed_at.localeCompare(b.computed_at));
  return months.flatMap((month) => {
    const end = addDays(addMonths(`${month}-01`, 1), -1);
    const latest = new Map<string, number>();
    for (const row of ordered) if (row.computed_at.slice(0, 10) <= end) latest.set(row.vendor_id, Number(row.score));
    if (!latest.size) return [];
    const values = [...latest.values()];
    return [{
      month,
      average: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
      vendors: values.length,
      highOrCritical: values.filter((v) => v >= 50).length,
    }];
  });
}

export function durationStats(days: number[]) {
  if (!days.length) return { count: 0, average: null, median: null };
  const sorted = [...days].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    count: days.length,
    average: Math.round(days.reduce((a, b) => a + b, 0) / days.length),
    median: sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2),
  };
}

export type StatusChange = { vendor_id: string; from_status: string | null; to_status: string; created_at: string };
const approved = ["approved", "approved_with_conditions", "active"];

/** Days from request to first approval, only for vendors whose history records both. */
export function onboardingDays(history: StatusChange[], between: { from: string; to: string }) {
  const byVendor = new Map<string, StatusChange[]>();
  for (const row of [...history].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    byVendor.set(row.vendor_id, [...(byVendor.get(row.vendor_id) ?? []), row]);
  }
  return [...byVendor].flatMap(([vendorId, rows]) => {
    const start = rows.find((r) => r.to_status === "requested" || r.from_status === "requested");
    const end = rows.find((r) => approved.includes(r.to_status));
    if (!start || !end || end.created_at <= start.created_at) return [];
    const finished = end.created_at.slice(0, 10);
    return finished >= between.from && finished <= between.to ? [{ vendorId, days: daysBetween(start.created_at, end.created_at) }] : [];
  });
}

export type ContractValue = { vendor_id: string; status: string; base_value: number | null; effective_date: string | null; end_date: string | null };

/**
 * Contract value against spend, per vendor, over complete months where both the contract term and spend
 * records exist. Contract value is an annual fee. Spend is recorded by vendor, not by contract.
 */
export function contractVsActual(contracts: ContractValue[], spend: SpendRow[], today: string) {
  if (!spend.length) return [];
  const dataStart = spend.reduce((min, r) => (r.period < min ? r.period : min), spend[0].period);
  const lastComplete = addDays(firstOfMonth(today), -1);
  const vendors = new Map<string, { expected: number; months: Set<string> }>();
  for (const c of contracts) {
    if (c.status !== "active" || c.base_value === null || !c.effective_date || !c.end_date) continue;
    const from = c.effective_date > dataStart ? c.effective_date : dataStart;
    const to = c.end_date < lastComplete ? c.end_date : lastComplete;
    if (from > to) continue;
    const months = monthsBetween(from, to);
    const entry = vendors.get(c.vendor_id) ?? { expected: 0, months: new Set<string>() };
    entry.expected += (Number(c.base_value) * months.length) / 12;
    months.forEach((m) => entry.months.add(m));
    vendors.set(c.vendor_id, entry);
  }
  return [...vendors].map(([vendorId, { expected, months }]) => {
    const actual = total(spend.filter((r) => r.vendor_id === vendorId && months.has(monthOf(r.period))));
    const planned = Math.round(expected * 100) / 100;
    return { vendorId, expected: planned, actual, variance: Math.round((actual - planned) * 100) / 100, months: months.size };
  });
}
