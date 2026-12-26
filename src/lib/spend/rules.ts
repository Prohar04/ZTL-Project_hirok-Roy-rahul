import { daysBetween } from "@/lib/domain/dates";

export type Rate = { currency: string; rate_to_base: number; rate_date: string };

/** The latest rate on or before `date`. Null when there is none: never assume parity. */
export function rateFor(rates: Rate[], currency: string, base: string, date: string): { rate: number; date: string } | null {
  if (currency === base) return { rate: 1, date };
  const latest = rates
    .filter((r) => r.currency === currency && r.rate_date <= date)
    .sort((a, b) => b.rate_date.localeCompare(a.rate_date))[0];
  return latest ? { rate: Number(latest.rate_to_base), date: latest.rate_date } : null;
}

export type CoveringContract = { vendor_id: string; status: string; effective_date: string | null; end_date: string | null };

export const isCovered = (contracts: CoveringContract[], vendorId: string, date: string) =>
  contracts.some((c) => c.vendor_id === vendorId && (c.status === "active" || c.status === "expired") &&
    (!c.effective_date || c.effective_date <= date) && (!c.end_date || date <= c.end_date));

export type InvoiceKey = { vendor_id: string; number: string; amount: number; currency: string; invoice_date: string };

const normal = (number: string) => number.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Same vendor with the same number, or the same amount within a week. */
export const isDuplicate = (invoice: InvoiceKey, earlier: InvoiceKey[]) =>
  earlier.some((other) => other.vendor_id === invoice.vendor_id && (
    normal(other.number) === normal(invoice.number) ||
    (Number(other.amount) === invoice.amount && other.currency === invoice.currency && Math.abs(daysBetween(other.invoice_date, invoice.invoice_date)) <= 7)));

export function invoiceStatus(flags: { duplicate: boolean; offContract: boolean; overOrder: boolean; hasOrder: boolean }) {
  if (flags.duplicate || flags.offContract || flags.overOrder) return "flagged";
  return flags.hasOrder ? "matched" : "recorded";
}

/** `contracts.value` is the annual fee, whatever the length of the term. */
export const monthlyFee = (annualValue: number) => Math.round((annualValue * 100) / 12) / 100;

export const annualised = (amount: number, termMonths: number) => Math.round((amount * 12 * 100) / Math.max(1, termMonths)) / 100;
