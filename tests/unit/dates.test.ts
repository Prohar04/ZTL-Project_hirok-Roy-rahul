import { describe, expect, test } from "vitest";

import { addMonths, daysBetween, noticeDeadline, today } from "@/lib/domain/dates";

describe("notice deadlines", () => {
  test("month ends clamp instead of spilling into the next month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-05-31", -3)).toBe("2026-02-28");
    expect(noticeDeadline("2026-03-31", 30)).toBe("2026-03-01");
  });

  test("leap years", () => {
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(noticeDeadline("2028-03-01", 1)).toBe("2028-02-29");
    expect(noticeDeadline("2027-03-01", 1)).toBe("2027-02-28");
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });

  test("today follows the workspace timezone, deadlines do not shift with it", () => {
    const now = new Date("2026-03-31T23:30:00Z");
    expect(today("Pacific/Auckland", now)).toBe("2026-04-01");
    expect(today("America/New_York", now)).toBe("2026-03-31");
    expect(noticeDeadline("2026-12-31", 90)).toBe("2026-10-02");
    expect(daysBetween(today("Pacific/Auckland", now), "2026-04-01")).toBe(0);
  });
});
