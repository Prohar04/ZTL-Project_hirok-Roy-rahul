export function formatMoney(amount: number | null | undefined, currency = "USD", compact = false): string {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
  }).format(amount);
}

/** Converts with integer-cent rounding so stored amounts stay exact to two decimals. */
export function convert(amount: number, rate: number): number {
  return Math.round(amount * rate * 100 * (1 + Number.EPSILON)) / 100;
}
