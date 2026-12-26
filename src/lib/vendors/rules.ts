import { findDuplicates, type Identity } from "@/lib/domain/duplicates";
import { approvalOnly, transitions, type VendorStatus } from "@/lib/domain/vendor-status";

import { currencies } from "./schema";

const tiers = ["low", "medium", "high", "critical"];

/**
 * Documents an industry pack asks for at a tier. A cautious appetite asks for the next tier's set.
 * An unknown tier gets the critical set, so missing information never lowers the bar.
 */
export function requiredDocuments(
  config: unknown,
  tier: string | null,
  appetite: string,
): string[] {
  let index = tiers.indexOf(tier ?? "");
  if (index < 0) index = tiers.length - 1;
  else if (appetite === "cautious") index = Math.min(index + 1, tiers.length - 1);
  return (config as Record<string, string[]> | null)?.[tiers[index]] ?? [];
}

export type Evidence = { type: string; status: string; expires_at: string | null };
export type ChecklistState = "received" | "awaiting_review" | "expired" | "missing";

export function checklist(
  required: string[],
  evidence: Evidence[],
  asOf: string,
): { type: string; state: ChecklistState }[] {
  return required.map((type) => {
    const found = evidence.filter((e) => e.type === type && e.status !== "rejected");
    const state: ChecklistState = found.some(
      (e) => e.status === "valid" && (!e.expires_at || e.expires_at >= asOf),
    )
      ? "received"
      : found.some((e) => e.status === "pending_review")
        ? "awaiting_review"
        : found.length
          ? "expired"
          : "missing";
    return { type, state };
  });
}

/**
 * Status changes a person may make with a button. Approval outcomes, submission, screening and
 * offboarding each have their own flow and are never a plain button.
 */
export function manualStatuses(status: string): VendorStatus[] {
  return (transitions[status as VendorStatus] ?? [])
    .filter(
      (to) =>
        !approvalOnly.includes(to) &&
        !["screening", "collecting_information", "offboarding", "offboarded"].includes(to) &&
        !(status === "pending_approval" && to === "rejected"),
    )
    .concat(status === "in_assessment" ? ["collecting_information"] : []);
}

export type ImportRow = {
  name: string;
  legal_name: string | null;
  website: string | null;
  registration_number: string | null;
  tax_id: string | null;
  category: string;
  description: string | null;
  annual_value: number | null;
  currency: string;
};

export const importColumns = [
  "name",
  "legal_name",
  "website",
  "registration_number",
  "tax_id",
  "category",
  "description",
  "annual_value",
  "currency",
];
export const IMPORT_LIMIT = 200;

/**
 * Sorts parsed CSV rows into those to create and those to report. Duplicates of existing vendors or of
 * earlier rows are reported, never merged. Any status column is ignored: imports start at "requested".
 */
export function prepareImport(
  rows: Record<string, string>[],
  existing: (Identity & { id: string })[],
  baseCurrency: string,
) {
  const accepted: ImportRow[] = [];
  const rejected: { line: number; name: string; reason: string }[] = [];
  const seen = [...existing];
  rows.forEach((row, index) => {
    const line = index + 2;
    const name = row.name?.trim() ?? "";
    const value = row.annual_value ? Number(row.annual_value.replaceAll(",", "")) : null;
    const currency = (row.currency || baseCurrency).toUpperCase();
    const reject = (reason: string) => rejected.push({ line, name, reason });
    if (!name || name.length > 200) return reject("A name of 1 to 200 characters is required");
    if (value !== null && !(value >= 0 && value <= 1e12))
      return reject("Annual value must be a positive number");
    if (!(currencies as readonly string[]).includes(currency))
      return reject(`Unsupported currency ${currency}`);
    const text = (key: string, max = 200) => row[key]?.trim().slice(0, max) || null;
    const item: ImportRow = {
      name,
      legal_name: text("legal_name"),
      website: text("website"),
      registration_number: text("registration_number", 80),
      tax_id: text("tax_id", 80),
      category: text("category", 80) ?? "Other",
      description: text("description", 4000),
      annual_value: value,
      currency,
    };
    const match = findDuplicates(item, seen)[0];
    if (match)
      return reject(
        `Possible duplicate of ${match.name}: ${match.reasons.join(", ").toLowerCase()}`,
      );
    seen.push({ ...item, id: `line-${line}` });
    accepted.push(item);
  });
  return { accepted, rejected };
}
