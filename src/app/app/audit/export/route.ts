import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { toCsv } from "@/lib/domain/csv";
import { rateLimit, requireContext } from "@/lib/tenancy/context";

import { auditQuery, parseFilters } from "../_lib/query";

const columns = ["created_at", "actor_name", "actor_role", "actor_kind", "action", "record_type", "record_id", "reason", "before", "after"];

/** CSV of the filtered log, including both sides of each change. Row security limits what the role gets. */
export const GET = apiHandler(async (request: Request) => {
  const ctx = await requireContext("ai.use");
  await rateLimit(ctx.sys(), `audit-export:${ctx.userId}`, 20, 3600);
  const filters = parseFilters(Object.fromEntries(new URL(request.url).searchParams));
  // shortcut: one API page (1,000 rows); page through it if a full export is ever needed.
  const events = await must(auditQuery(ctx, filters, 1000));
  const rows = events.map((e) => ({ ...e, before: e.before ? JSON.stringify(e.before) : "", after: e.after ? JSON.stringify(e.after) : "" }));
  return new Response(toCsv(rows, columns.map((key) => ({ key, label: key }))), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="audit-log.csv"', "Cache-Control": "no-store" },
  });
});
