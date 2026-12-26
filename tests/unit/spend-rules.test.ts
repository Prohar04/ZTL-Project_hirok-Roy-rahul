import { describe, expect, test } from "vitest";

import { annualised, invoiceStatus, isCovered, isDuplicate, rateFor } from "@/lib/spend/rules";

const rates = [
  { currency: "EUR", rate_to_base: 1.1, rate_date: "2026-01-01" },
  { currency: "EUR", rate_to_base: 1.2, rate_date: "2026-03-01" },
];
const invoice = { vendor_id: "v", number: "INV-001", amount: 100, currency: "USD", invoice_date: "2026-05-10" };

describe("spend rules", () => {
  test("uses the latest rate on or before the date and never assumes parity", () => {
    expect(rateFor(rates, "EUR", "USD", "2026-02-10")).toEqual({ rate: 1.1, date: "2026-01-01" });
    expect(rateFor(rates, "EUR", "USD", "2026-04-01")?.rate).toBe(1.2);
    expect(rateFor(rates, "EUR", "USD", "2025-12-31")).toBeNull();
    expect(rateFor(rates, "GBP", "USD", "2026-04-01")).toBeNull();
    expect(rateFor([], "USD", "USD", "2026-04-01")?.rate).toBe(1);
  });

  test("flags the same number or the same amount within a week, per vendor", () => {
    expect(isDuplicate({ ...invoice, number: "inv 001", amount: 5 }, [invoice])).toBe(true);
    expect(isDuplicate({ ...invoice, number: "B", invoice_date: "2026-05-15" }, [invoice])).toBe(true);
    expect(isDuplicate({ ...invoice, number: "B", invoice_date: "2026-06-10" }, [invoice])).toBe(false);
    expect(isDuplicate({ ...invoice, vendor_id: "w" }, [invoice])).toBe(false);
  });

  test("coverage, status and annualising", () => {
    const contract = { vendor_id: "v", status: "active", effective_date: "2026-01-01", end_date: "2026-12-31" };
    expect(isCovered([contract], "v", "2026-05-10")).toBe(true);
    expect(isCovered([contract], "v", "2027-01-01")).toBe(false);
    expect(isCovered([{ ...contract, status: "draft" }], "v", "2026-05-10")).toBe(false);
    expect(invoiceStatus({ duplicate: false, offContract: false, overOrder: false, hasOrder: true })).toBe("matched");
    expect(invoiceStatus({ duplicate: true, offContract: false, overOrder: false, hasOrder: true })).toBe("flagged");
    expect(annualised(3600, 36)).toBe(1200);
  });
});
