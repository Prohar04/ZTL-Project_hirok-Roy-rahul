import { existsSync, readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { sensitivityOf } from "@/lib/content/classification";
import { exampleScore } from "@/lib/content/example-score";
import { loadSchema, parseSchema } from "@/lib/content/schema";
import { publicRoutes } from "@/lib/content/site";
import { testNames } from "@/lib/content/test-evidence";

describe("schema documentation", () => {
  const { files, tables } = loadSchema();
  const table = (name: string) => tables.find((t) => t.name === name)!;
  const sql = files.map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");

  test("lists every table the migrations create", () => {
    expect(tables).toHaveLength([...sql.matchAll(/^create table /gm)].length);
  });

  test("reads columns, references, domains and read access", () => {
    expect(table("vendors").columns.find((c) => c.name === "business_owner_id")).toMatchObject({
      type: "uuid",
      references: "staff",
    });
    expect(table("vendors").columns.find((c) => c.name === "annual_value")?.type).toBe(
      "numeric(18,2)",
    );
    expect(table("vendors")).toMatchObject({ area: "Vendors", read: "all roles" });
    expect(table("invoices").read).toBe("finance roles");
    expect(table("tasks").read).toBe("internal roles, or own rows");
    expect(table("findings").read).toBe("internal roles");
    expect(table("config").read).toBe("no table access");
  });

  test("picks up columns added by a later migration", () => {
    const later = parseSchema(
      "create table public.a (\n  id uuid primary key\n);\nalter table public.a add column note text not null;\n",
    );
    expect(later[0].columns.map((c) => c.name)).toEqual(["id", "note"]);
  });

  test("an empty or table-free migration yields no tables", () => {
    expect(parseSchema("")).toEqual([]);
    expect(parseSchema("-- only a comment\ncreate index on public.a (id);\n")).toEqual([]);
  });

  test("commas and brackets inside quoted defaults do not split a column", () => {
    const [table] = parseSchema(
      "create table public.a (\n  tags text[] not null default '{x,y}', note text default 'a, (b'\n);\n",
    );
    expect(table.columns.map((c) => [c.name, c.type, c.required])).toEqual([
      ["tags", "text[]", true],
      ["note", "text", false],
    ]);
  });

  test("every table has a sensitivity class", () => {
    expect(tables.filter((t) => !sensitivityOf.has(t.name)).map((t) => t.name)).toEqual([]);
  });

  test("the documented idle limit matches the cron job", () => {
    expect(readFileSync("src/app/api/cron/daily/route.ts", "utf8")).toContain("IDLE_DAYS = 30");
  });
});

describe("public site", () => {
  test("every listed public route has a page", () => {
    for (const route of publicRoutes)
      expect(existsSync(`src/app${route === "/" ? "" : route}/page.tsx`), route).toBe(true);
  });

  test("the example score shows each rule it claims", () => {
    const base = exampleScore([]);
    expect(base.level).toBe("medium");
    expect(exampleScore(["expired"]).score).toBeGreaterThan(base.score);
    expect(exampleScore(["finding"]).score).toBe(75);
    expect(exampleScore(["sanctions", "finding"]).score).toBe(90);
  });

  test("floors do not stack and every scenario together stays at the highest floor", () => {
    expect(exampleScore(["expired", "finding", "sanctions"]).score).toBe(90);
    expect(
      exampleScore(["expired"]).breakdown.find((r) => r.key === "security_controls"),
    ).toMatchObject({ status: "expired", value: 75 });
  });

  test("a file without tests has no test names", () => {
    expect(testNames("")).toEqual([]);
    expect(testNames('const x = 1; // test("not one")')).toEqual([]);
  });

  test("test names are read from plain and parameterised tests", () => {
    expect(
      testNames('  test("one", () => {});\ntest.each([\n  [1],\n])("two %s", () => {});'),
    ).toEqual(["one", "two %s"]);
  });
});
