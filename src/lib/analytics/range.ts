import { defaultRange, type Range } from "./spend";

const valid = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The dates in the URL, or the last twelve months when missing, malformed, reversed or absurdly long. */
export function rangeFrom(params: Record<string, string | string[] | undefined>, today: string): Range {
  const fallback = defaultRange(today);
  const from = valid(params.from) ? params.from : fallback.from;
  const to = valid(params.to) ? params.to : fallback.to;
  return from <= to && Number(from.slice(0, 4)) >= 2000 && Number(to.slice(0, 4)) <= 2100 ? { from, to } : fallback;
}
