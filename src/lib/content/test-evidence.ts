import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * LEAD FILLS THIS after running the suites. Leave null until a run has really happened.
 * Example: { date: "2026-12-26", commands: [{ command: "pnpm test:db", result: "15 of 15 passed" }] }
 */
export const lastRun: { date: string; commands: { command: string; result: string }[] } | null =
  null;

/** Test names as written in the test files. Listing a test says it exists, not that it passed. */
export function testNames(source: string) {
  return [...source.matchAll(/(?:^\s*(?:test|it)\(|\]\)\()\s*(["'`])((?:\\.|(?!\1).)+)\1/gm)].map(
    (m) => m[2],
  );
}

export function loadTests() {
  return (["tests/db", "tests/unit", "tests/e2e"] as const).flatMap((directory) =>
    readdirSync(join(process.cwd(), directory))
      .filter((file) => /\.(test|spec)\.ts$/.test(file))
      .sort()
      .map((file) => ({
        file: `${directory}/${file}`,
        names: testNames(readFileSync(join(process.cwd(), directory, file), "utf8")),
      })),
  );
}
