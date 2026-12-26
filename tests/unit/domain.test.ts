import { describe, expect, test } from "vitest";

import { can } from "@/lib/auth/permissions";
import { parseCsv, toCsv } from "@/lib/domain/csv";
import { findDuplicates, normalizeDomain } from "@/lib/domain/duplicates";
import { convert, formatMoney } from "@/lib/domain/money";
import { approvalOnly, canTransition, transitions, vendorStatuses } from "@/lib/domain/vendor-status";

describe("vendor status", () => {
  test("approval cannot be skipped", () => {
    expect(canTransition("requested", "approved")).toBe(false);
    expect(canTransition("requested", "active")).toBe(false);
    expect(canTransition("in_assessment", "approved")).toBe(false);
    expect(canTransition("pending_approval", "approved")).toBe(true);
    expect(approvalOnly).toContain("approved");
  });

  test("offboarded is final and every target is a real status", () => {
    expect(transitions.offboarded).toEqual([]);
    for (const targets of Object.values(transitions)) for (const to of targets) expect(vendorStatuses).toContain(to);
    expect(canTransition("nonsense", "active")).toBe(false);
  });
});

describe("duplicates", () => {
  const existing = [{ id: "1", name: "Acme Cloud Ltd", website: "https://www.acme.example/about", registration_number: "AB-123", tax_id: null }];

  test("matches domain, identifiers and name, and says why", () => {
    expect(findDuplicates({ name: "Different", website: "acme.example" }, existing)[0].reasons).toEqual(["Same web domain"]);
    expect(findDuplicates({ name: "acme cloud", registration_number: "ab 123" }, existing)[0].reasons).toEqual(["Same registration number", "Same name"]);
    expect(findDuplicates({ name: "Other", website: "other.example" }, existing)).toEqual([]);
  });

  test("empty identifiers never match each other", () => {
    expect(findDuplicates({ name: "Zed", tax_id: "" }, existing)).toEqual([]);
    expect(normalizeDomain("not a domain")).toBeNull();
  });
});

describe("csv", () => {
  test("neutralises formulas and round-trips quoting", () => {
    const csv = toCsv([{ name: '=HYPERLINK("x")', note: "a, b\n\"c\"" }, { name: "Plain", note: -5 }], [{ key: "name", label: "Name" }, { key: "note", label: "Note" }]);
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual({ name: '\'=HYPERLINK("x")', note: 'a, b\n"c"' });
    expect(rows[1].note).toBe("-5");
  });

  test("empty input has no rows", () => expect(parseCsv("")).toEqual([]));
});

describe("money and permissions", () => {
  test("conversion keeps two exact decimals", () => {
    expect(convert(1.005, 1)).toBe(1.01);
    expect(convert(100, 1.0837)).toBe(108.37);
    expect(formatMoney(null)).toBe("—");
  });

  test("requesters cannot decide, score or export", () => {
    for (const permission of ["approval.decide", "score.override", "data.export", "contract.manage"] as const) expect(can("requester", permission)).toBe(false);
    expect(can("requester", "intake.create")).toBe(true);
  });
});
