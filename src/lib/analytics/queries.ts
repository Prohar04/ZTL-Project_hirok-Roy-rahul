import "server-only";

import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { canReadSpend } from "@/lib/spend/access";
import type { Ctx } from "@/lib/tenancy/context";

import { concentrationOf } from "./concentration";
import { compare, defaultRange, groupSpend, inRange, type GroupBy, type SpendRow } from "./spend";

type Page<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>;

/** Reads every row: the API caps a response at 1,000, which would silently understate totals. Order the query. */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += 1000) {
    const batch = await must(page(start, start + 999));
    rows.push(...batch);
    if (batch.length < 1000) return rows;
  }
}

/** Every spend record of the workspace the acting role may read, in base currency. */
export async function loadSpend(ctx: Ctx): Promise<SpendRow[]> {
  const rows = await fetchAll((a, b) => ctx.db.from("spend_records").select("vendor_id, department_id, category, period, amount")
    .eq("workspace_id", ctx.workspace.id).order("period").order("id").range(a, b));
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

const restricted = { restricted: true, reason: "The acting role cannot read spend. This is not the same as zero spend." } as const;

async function names(ctx: Ctx, groupBy: GroupBy) {
  if (groupBy !== "vendor" && groupBy !== "department") return new Map<string, string>();
  const rows = await must(ctx.db.from(groupBy === "vendor" ? "vendors" : "departments").select("id, name").eq("workspace_id", ctx.workspace.id));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** Spend facts for a period, with the change against the same number of months before it. */
export async function spendSummary(ctx: Ctx, { from, to, groupBy = "vendor" }: { from?: string; to?: string; groupBy?: GroupBy } = {}) {
  if (!canReadSpend(ctx.role)) return restricted;
  const fallback = defaultRange(today(ctx.workspace.timezone));
  const range = { from: from ?? fallback.from, to: to ?? fallback.to };
  const [rows, labels] = await Promise.all([loadSpend(ctx), names(ctx, groupBy)]);
  return { restricted: false, currency: ctx.workspace.base_currency, ...range, ...compare(rows, range), groups: groupSpend(inRange(rows, range), groupBy, labels) } as const;
}

/** Vendors and the providers behind them. */
export const loadSupply = (ctx: Ctx) => Promise.all([
  fetchAll((a, b) => ctx.db.from("vendors").select("id, name, tier, single_source, status").eq("workspace_id", ctx.workspace.id).order("id").range(a, b)),
  fetchAll((a, b) => ctx.db.from("vendor_relationships").select("vendor_id, related_name, relationship").eq("workspace_id", ctx.workspace.id).order("id").range(a, b)),
]);

/** Spend concentration, single-source vendors and fourth parties shared by several vendors. */
export async function concentration(ctx: Ctx, { from, to }: { from?: string; to?: string } = {}) {
  if (!canReadSpend(ctx.role)) return restricted;
  const fallback = defaultRange(today(ctx.workspace.timezone));
  const range = { from: from ?? fallback.from, to: to ?? fallback.to };
  const [rows, [vendors, relationships]] = await Promise.all([loadSpend(ctx), loadSupply(ctx)]);
  return { restricted: false, currency: ctx.workspace.base_currency, ...range, ...concentrationOf(inRange(rows, range), vendors, relationships) } as const;
}
