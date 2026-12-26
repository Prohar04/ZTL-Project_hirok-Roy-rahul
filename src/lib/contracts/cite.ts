import { addMonths, daysBetween, isoDate, toDate } from "@/lib/domain/dates";

/** Whitespace, curly quotes and case are ignored when matching; `map` points back into the original. */
function collapse(source: string) {
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < source.length; i++) {
    let char = source[i];
    if (/\s/.test(char)) {
      if (!text || text.endsWith(" ")) continue;
      char = " ";
    }
    text += char.replace(/[’‘]/, "'").replace(/[“”]/, '"').toLowerCase()[0];
    map.push(i);
  }
  return { text, map };
}

export function locate(page: string, quote: string): { start: number; end: number } | null {
  const wanted = collapse(quote).text.trim();
  if (wanted.length < 4) return null;
  const { text, map } = collapse(page);
  const at = text.indexOf(wanted);
  return at < 0 ? null : { start: map[at], end: map[at + wanted.length - 1] + 1 };
}

/** The quote as it appears on the cited page (1-based), or null when it is not there. */
export function verifyQuote(pages: string[], page: number | null | undefined, quote: string | null | undefined) {
  const source = page ? pages[page - 1] : undefined;
  const found = source && quote ? locate(source, quote) : null;
  return found ? { page: page!, quote: source!.slice(found.start, found.end) } : null;
}

const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function date(year: number, month: number, day: number) {
  const value = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const parsed = toDate(value);
  return !Number.isNaN(parsed.getTime()) && isoDate(parsed) === value ? value : null;
}

/** Every unambiguous calendar date written in the text, in reading order. 03/04/2026 is ambiguous and skipped. */
export function parseDates(text: string): string[] {
  const name = months.join("|");
  const pattern = new RegExp(
    `(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:day\\s+of\\s+)?(${name}),?\\s+(\\d{4})|(${name})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})|(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4})`,
    "gi",
  );
  const found: string[] = [];
  for (const m of text.matchAll(pattern)) {
    let value: string | null = null;
    if (m[1]) value = date(+m[1], +m[2], +m[3]);
    else if (m[4]) value = date(+m[6], months.indexOf(m[5].toLowerCase()) + 1, +m[4]);
    else if (m[7]) value = date(+m[9], months.indexOf(m[7].toLowerCase()) + 1, +m[8]);
    else if (+m[10] > 12) value = date(+m[12], +m[11], +m[10]);
    else if (+m[11] > 12) value = date(+m[12], +m[10], +m[11]);
    if (value) found.push(value);
  }
  return found;
}

const words: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, twelve: 12, fourteen: 14, fifteen: 15, "twenty-four": 24,
  thirty: 30, "thirty-six": 36, "forty-five": 45, "forty-eight": 48, sixty: 60, "seventy-two": 72, ninety: 90,
};

export type Period = { n: number; unit: "day" | "month" | "year" };

/** "90 days", "ninety (90) days", "three months". */
export function parsePeriods(text: string): Period[] {
  const pattern = new RegExp(`\\b(?:(\\d{1,4})\\)?|(${Object.keys(words).join("|")}))[\\s-]*(?:calendar[\\s-]+)?(day|month|year)s?`, "gi");
  return [...text.matchAll(pattern)].map((m) => ({ n: m[1] ? +m[1] : words[m[2].toLowerCase()], unit: m[3].toLowerCase() as Period["unit"] }));
}

/** Months are counted back from the end date on the calendar, not as 30 days each. */
export function periodDays({ n, unit }: Period, endDate?: string | null) {
  if (unit === "day") return n;
  const count = unit === "year" ? n * 12 : n;
  return endDate ? daysBetween(addMonths(endDate, -count), endDate) : count * 30;
}

const symbols: Record<string, string> = { $: "USD", "€": "EUR", "£": "GBP" };
const codes = "USD|EUR|GBP|CHF|SEK|NOK|DKK|AUD|CAD|NZD|SGD|HKD|INR|JPY|ZAR|AED|BRL|PLN";

export function parseAmounts(text: string): { amount: number; currency: string }[] {
  const number = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(\\s?(?:million|thousand)\\b)?";
  const pattern = new RegExp(`(?:\\b(${codes})\\s?|([$€£]))\\s?${number}|\\b${number}\\s?(${codes})\\b`, "g");
  return [...text.matchAll(pattern)].map((m) => {
    const scale = (m[4] ?? m[6])?.trim();
    const amount = Number((m[3] ?? m[5]).replaceAll(",", "")) * (scale === "million" ? 1_000_000 : scale === "thousand" ? 1000 : 1);
    return { amount, currency: m[1] ?? (m[2] ? symbols[m[2]] : m[7]) };
  });
}

/** A field value in the form it is stored: ISO date, whole days, plain number, currency code, yes or no. */
export function canonicalValue(key: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (key === "effective_date" || key === "end_date") return /^\d{4}-\d{2}-\d{2}$/.test(text) && parseDates(text)[0] === text ? text : null;
  if (key === "notice_period_days") return /^\d{1,4}$/.test(text) ? String(Number(text)) : null;
  if (key === "value") {
    const amount = Number(text.replaceAll(",", ""));
    return Number.isFinite(amount) && amount >= 0 ? String(amount) : null;
  }
  if (key === "currency") return /^[a-z]{3}$/i.test(text) ? text.toUpperCase() : null;
  if (key === "auto_renewal") return /^(yes|true)$/i.test(text) ? "yes" : /^(no|false)$/i.test(text) ? "no" : null;
  return text.slice(0, 1000);
}

/**
 * A real quote with a wrong value must not pass: dates, periods, amounts and currencies have to be
 * readable in the quote itself. Returns the value to store, or null to reject the candidate.
 */
export function checkValue(key: string, value: string, quote: string, endDate?: string | null): string | null {
  const canonical = canonicalValue(key, value);
  if (canonical === null) return null;
  if (key === "effective_date" || key === "end_date") return parseDates(quote).includes(canonical) ? canonical : null;
  if (key === "notice_period_days") {
    // The number comes from the quote; the model's month arithmetic may be a few days out.
    const match = parsePeriods(quote)
      .map((period) => ({ days: periodDays(period, endDate), slack: period.unit === "day" ? 0 : 3 * (period.unit === "year" ? 4 : 1) }))
      .find((p) => Math.abs(p.days - Number(canonical)) <= p.slack);
    return match ? String(match.days) : null;
  }
  if (key === "value") return parseAmounts(quote).some((a) => a.amount === Number(canonical)) ? canonical : null;
  if (key === "currency") return parseAmounts(quote).some((a) => a.currency === canonical) || quote.includes(canonical) ? canonical : null;
  if (key === "auto_renewal") return /renew/i.test(quote) ? canonical : null;
  return canonical;
}
