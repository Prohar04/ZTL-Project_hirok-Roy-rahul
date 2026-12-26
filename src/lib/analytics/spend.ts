import { addDays, addMonths } from "@/lib/domain/dates";

export type SpendRow = { vendor_id: string; department_id: string | null; category: string; period: string; amount: number };
export type Range = { from: string; to: string };
export type GroupBy = "vendor" | "category" | "department" | "month";
export type Group = { key: string; label: string; amount: number; share: number };

export const monthOf = (date: string) => date.slice(0, 7);
export const firstOfMonth = (date: string) => `${monthOf(date)}-01`;

/** Sums in integer cents so long columns stay exact. */
export const total = (rows: { amount: number }[]) => rows.reduce((cents, r) => cents + Math.round(Number(r.amount) * 100), 0) / 100;

export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  for (let m = firstOfMonth(from); m <= to; m = addMonths(m, 1)) months.push(monthOf(m));
  return months;
}

/** Twelve calendar months ending today. */
export const defaultRange = (today: string): Range => ({ from: addMonths(firstOfMonth(today), -11), to: today });

/** The same number of calendar months immediately before. A range ending on a month end maps to a month end. */
export function previousRange({ from, to }: Range): Range {
  const months = monthsBetween(from, to).length;
  const monthEnd = addDays(to, 1).endsWith("-01");
  return { from: addMonths(from, -months), to: monthEnd ? addDays(addMonths(addDays(to, 1), -months), -1) : addMonths(to, -months) };
}

/** Spend is recorded by whole month, so a range includes every month it touches. */
export const inRange = <T extends { period: string }>(rows: T[], { from, to }: Range) =>
  rows.filter((r) => monthOf(r.period) >= monthOf(from) && monthOf(r.period) <= monthOf(to));

/** No change is reported unless the records reach back over the whole earlier period. */
export function compare(rows: SpendRow[], range: Range) {
  const previous = previousRange(range);
  const covered = rows.some((r) => monthOf(r.period) <= monthOf(previous.from));
  const now = total(inRange(rows, range));
  const before = covered ? total(inRange(rows, previous)) : null;
  return { total: now, previousTotal: before, change: before ? (now - before) / before : null };
}

export function groupSpend(rows: SpendRow[], groupBy: GroupBy, names: Map<string, string> = new Map()): Group[] {
  const keyOf = (r: SpendRow) =>
    groupBy === "vendor" ? r.vendor_id : groupBy === "category" ? r.category : groupBy === "department" ? (r.department_id ?? "") : monthOf(r.period);
  const groups = new Map<string, SpendRow[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  const all = total(rows);
  const result = [...groups].map(([key, members]) => {
    const amount = total(members);
    return { key, label: names.get(key) ?? (key || "Unassigned"), amount, share: all ? amount / all : 0 };
  });
  return result.sort((a, b) => (groupBy === "month" ? a.key.localeCompare(b.key) : b.amount - a.amount));
}

/** Month by month, with the matching month of the previous period when records cover it. */
export function monthlySeries(rows: SpendRow[], range: Range) {
  const covered = compare(rows, range).previousTotal !== null;
  const count = monthsBetween(range.from, range.to).length;
  const sums = new Map(groupSpend(rows, "month").map((g) => [g.key, g.amount]));
  const inside = new Map(groupSpend(inRange(rows, range), "month").map((g) => [g.key, g.amount]));
  return monthsBetween(range.from, range.to).map((month) => ({
    month,
    actual: inside.get(month) ?? 0,
    previous: covered ? (sums.get(monthOf(addMonths(`${month}-01`, -count))) ?? 0) : undefined,
  }));
}

export const FORECAST_MINIMUM_MONTHS = 6;

/**
 * A least-squares line through the last 12 complete months, projected forward. Null with fewer than six months.
 * shortcut: no seasonality; add it when there are two or more years of records.
 */
export function forecast(rows: SpendRow[], today: string, horizon = 3) {
  const complete = rows.filter((r) => monthOf(r.period) < monthOf(today));
  if (!complete.length) return null;
  const first = complete.reduce((min, r) => (r.period < min ? r.period : min), complete[0].period);
  const sums = new Map(groupSpend(complete, "month").map((g) => [g.key, g.amount]));
  const values = monthsBetween(first, addDays(firstOfMonth(today), -1)).slice(-12).map((m) => sums.get(m) ?? 0);
  if (values.length < FORECAST_MINIMUM_MONTHS) return null;

  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  const slope = values.reduce((sum, y, x) => sum + (x - meanX) * (y - meanY), 0) / values.reduce((sum, _, x) => sum + (x - meanX) ** 2, 0);
  // The current month is still open, so the projection starts with it.
  const points = Array.from({ length: horizon }, (_, i) => ({
    month: monthOf(addMonths(firstOfMonth(today), i)),
    amount: Math.max(0, Math.round((meanY + slope * (n + i - meanX)) * 100) / 100),
  }));
  return { points, basedOn: n };
}
