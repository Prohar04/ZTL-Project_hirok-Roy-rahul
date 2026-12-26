import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";

/** A stored field value as a reader expects it. */
export function fieldValue(key: string, value: string | null, currency: string) {
  if (value === null || value === "") return "Not found";
  if ((key === "effective_date" || key === "end_date") && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDate(value);
  if (key === "value" && Number.isFinite(Number(value))) return formatMoney(Number(value), currency);
  if (key === "notice_period_days") return `${value} days`;
  if (key === "auto_renewal") return /^(yes|true)$/i.test(value) ? "Yes" : "No";
  if (key === "contract_type") return label(value);
  return value;
}
