import { expect, test } from "vitest";

import { safeRedirectPath } from "@/lib/safe-redirect";

test("keeps paths on this site", () => {
  expect(safeRedirectPath("/dashboard?tab=1#top")).toBe("/dashboard?tab=1#top");
});

test.each([
  null,
  "",
  "dashboard",
  "https://evil.com",
  "//evil.com",
  "/\\evil.com",
  "/\t/evil.com",
  "/..//evil.com",
])("rejects %j", (next) => {
  expect(safeRedirectPath(next)).toBe("/");
});
