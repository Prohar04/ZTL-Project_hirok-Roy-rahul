import { addDays, addMonths } from "@/lib/domain/dates";
import type { ContractFieldKey } from "@/lib/seed/contract-keys";

import { parseAmounts, parseDates, parsePeriods, periodDays } from "./cite";
import type { Extraction, FoundObligation } from "./types";

/** Sentences as exact substrings of the page, so each can be cited verbatim. */
export function sentences(page: string): string[] {
  return page.split(/(?<=[.!?;])\s+(?=[A-Z("“])|\n\s*\n/).map((s) => s.trim()).filter((s) => s.length > 8);
}

type Line = { text: string; page: number };
export const lines = (pages: string[]): Line[] => pages.flatMap((page, i) => sentences(page).map((text) => ({ text, page: i + 1 })));

const clip = (text: string, max = 300) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

const textFields: [ContractFieldKey, RegExp[]][] = [
  ["termination_rights", [/terminat\w* .{0,60}for convenience/i, /(may|right to) .{0,30}terminat/i]],
  ["liability_cap", [/liability .{0,120}(shall not exceed|is limited to|will not exceed|capped)/i, /(aggregate|total) liability/i, /unlimited liability|liability .{0,40}unlimited/i]],
  ["indemnities", [/indemnif/i]],
  ["data_protection", [/personal data|data protection|\bGDPR\b/i]],
  ["breach_notification", [/notif\w+ .{0,100}(breach|security incident)/i, /(breach|security incident).{0,100}notif/i]],
  ["audit_rights", [/(right to|may|shall (allow|permit)) .{0,60}audit/i, /\baudit rights?\b/i]],
  ["sla", [/(uptime|availability) .{0,60}\d{2}(\.\d+)?\s?%|\d{2}(\.\d+)?\s?% .{0,40}(uptime|availability)/i, /service levels?/i]],
  ["payment_terms", [/(invoices?|payment|fees) .{0,80}(within|net) .{0,20}\d+/i, /\bnet\s?\d{2}\b/i]],
  ["governing_law", [/governed by .{0,40}laws? of|governing law/i]],
];

/** Deterministic extraction. It reports only what it can quote; anything else is left out as not found. */
export function extractByRules(pages: string[]): Extraction {
  const all = lines(pages);
  const fields: Extraction["fields"] = {};
  const set = (key: ContractFieldKey, line: Line, value: string, confidence = 0.6) => {
    fields[key] ??= { value, page: line.page, quote: line.text, confidence };
  };
  const first = (pattern: RegExp, where: (line: Line) => boolean = () => true) => all.find((line) => pattern.test(line.text) && where(line));

  const parties = /\bbetween\s+([\s\S]+?)\s+and\s+([\s\S]+?)(?=\s*\(|\s*[,;]|\.\s|\.$|$)/i;
  const between = first(parties);
  if (between) {
    const [, a, b] = between.text.match(parties)!;
    set("parties", between, clip(`${a.replace(/\s*\([^)]*\)\s*$/, "").split(/,\s*(?:a|an|whose)\b/)[0]} and ${b}`, 200), 0.65);
  }

  const kinds: [RegExp, string][] = [
    [/data processing (agreement|addendum)/i, "dpa"], [/non-?disclosure agreement/i, "nda"], [/statement of work/i, "sow"],
    [/master (services?|subscription) agreement/i, "msa"], [/software[- ]as[- ]a[- ]service|\bsaas\b|subscription agreement/i, "saas"],
  ];
  // The title is what names the type, so the earliest mention wins.
  const typed = all.map((line) => ({ line, kind: kinds.find(([pattern]) => pattern.test(line.text))?.[1] })).find((x) => x.kind);
  if (typed) set("contract_type", typed.line, typed.kind!, 0.7);

  const valued =
    first(/total (contract )?value|contract value|annual (contract value|fee|fees|charges|subscription)/i, (l) => parseAmounts(l.text).length > 0) ??
    first(/\b(fees?|price|charges?)\b/i, (l) => parseAmounts(l.text).length > 0 && !/liabilit|insurance|credit/i.test(l.text));
  if (valued) {
    const { amount, currency } = parseAmounts(valued.text)[0];
    set("value", valued, String(amount));
    set("currency", valued, currency, 0.75);
  }

  const effective = first(/effective date|commenc|effective (as of|from|on)|\bdated\b|entered into/i, (l) => parseDates(l.text).length > 0);
  if (effective) set("effective_date", effective, parseDates(effective.text)[0], 0.75);

  const ending = first(/expir\w+|end date|ends? on|terminates? on|\buntil\b|\bthrough\b|renewal date/i, (l) => parseDates(l.text).length > 0 && !/certificat|insurance|quote/i.test(l.text));
  if (ending) set("end_date", ending, parseDates(ending.text).at(-1)!, 0.75);
  else if (fields.effective_date) {
    const term = first(/\bterm\b/i, (l) => parsePeriods(l.text).some((p) => p.unit !== "day"));
    if (term) {
      const period = parsePeriods(term.text).find((p) => p.unit !== "day")!;
      const end = addDays(addMonths(fields.effective_date.value, period.unit === "year" ? period.n * 12 : period.n), -1);
      set("end_date", term, end, 0.5);
    }
  }

  const noRenew = first(/(not|never) (be )?(automatically )?renew|not renew automatically|no automatic renewal/i);
  const renews = first(/automatically (be )?renew|renews? automatically|auto-?renew|successive .{0,30}(terms|periods)/i);
  if (noRenew) set("auto_renewal", noRenew, "no", 0.75);
  else if (renews) set("auto_renewal", renews, "yes", 0.75);

  const notice = all
    .filter((l) => /notice/i.test(l.text) && parsePeriods(l.text).length && !/breach|incident|price|invoice/i.test(l.text))
    .map((line) => ({ line, score: (/renew|expir|end of .{0,30}term/i.test(line.text) ? 2 : 0) + (/terminat/i.test(line.text) ? 1 : 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)[0];
  if (notice) {
    // The notice period is the one written next to the word "notice", not the renewal term.
    const near = notice.line.text.slice(Math.max(0, notice.line.text.search(/notice/i) - 80));
    const period = parsePeriods(near).find((p) => p.unit === "day") ?? parsePeriods(near)[0] ?? parsePeriods(notice.line.text)[0];
    set("notice_period_days", notice.line, String(periodDays(period, fields.end_date?.value)), notice.score >= 2 ? 0.7 : 0.45);
  }

  for (const [key, patterns] of textFields) {
    for (const pattern of patterns) {
      const line = first(pattern);
      if (line) set(key, line, clip(line.text));
    }
  }

  const obligations: FoundObligation[] = [];
  const duty = /\b(Supplier|Vendor|Provider|Processor|Customer|Client)\s+(?:shall|must|will)\s+(?:\w+ly\s+)?(provide|deliver|maintain|submit|notify|report|return|delete|carry|hold|conduct|perform|review|certify|give|test)\b/i;
  for (const line of all) {
    const match = line.text.match(duty);
    if (!match || obligations.length >= 10) continue;
    obligations.push({
      title: clip(line.text.slice(match.index), 120),
      party: /customer|client/i.test(match[1]) ? "us" : "vendor",
      due_date: parseDates(line.text)[0] ?? null,
      recurrence: /annual|each year|yearly/i.test(line.text) ? "annual" : /quarter/i.test(line.text) ? "quarterly" : /month(ly| end)/i.test(line.text) ? "monthly" : null,
      page: line.page,
      quote: line.text,
    });
  }
  if (obligations.length) {
    const lead = obligations[0];
    fields.obligations = { value: clip(obligations.map((o) => o.title).join(" | "), 500), page: lead.page, quote: lead.quote, confidence: 0.5 };
  }
  return { fields, obligations };
}
