/** Calendar dates are `YYYY-MM-DD` strings, computed in UTC so no timezone can shift a deadline. */
const DAY = 86_400_000;

export const toDate = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`);
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(value: string, days: number): string {
  return isoDate(new Date(toDate(value).getTime() + days * DAY));
}

/** Month arithmetic that clamps to the month's last day: 31 Jan + 1 month is 28 or 29 Feb. */
export function addMonths(value: string, months: number): string {
  const date = toDate(value);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return isoDate(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY);
}

/** Last day on which notice can still be given. */
export function noticeDeadline(endDate: string, noticeDays: number): string {
  return addDays(endDate, -noticeDays);
}

/** Today's date in the workspace timezone. */
export function today(timezone = "UTC", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function formatDate(value: string | null | undefined, timezone = "UTC"): string {
  if (!value) return "—";
  const dateOnly = value.length === 10;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: dateOnly ? "UTC" : timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
  }).format(dateOnly ? toDate(value) : new Date(value));
}
