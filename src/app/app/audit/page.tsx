import type { Metadata } from "next";

import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { ai } from "@/lib/i18n/ai";
import { label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

import { actorKinds, auditQuery, parseFilters, recordTypes } from "./_lib/query";

export const metadata: Metadata = { title: ai.audit.title };

// shortcut: the API returns at most 1,000 rows per request; page through it if older entries must be listed.
const LIMIT = 500;
const select = "border-input bg-background block h-8 rounded-lg border px-2 text-sm";

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = <PageHeader title={ai.audit.title} description={ai.audit.description} />;
  // Every role except requester reads the audit log; row security enforces the same.
  if (!can(ctx.role, "ai.use")) return <div className="space-y-6">{header}<Alert><AlertDescription>{ai.audit.restricted}</AlertDescription></Alert></div>;
  const filters = parseFilters(await searchParams);
  const events = await must(auditQuery(ctx, filters, LIMIT));
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();

  return (
    <div className="space-y-6">
      {header}
      <form action="/app/audit" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="type">Record type</Label>
          <select id="type" name="type" defaultValue={filters.type} className={select}>
            <option value="">All</option>
            {recordTypes.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="by">Made by</Label>
          <select id="by" name="by" defaultValue={filters.by} className={select}>
            <option value="">Anyone</option>
            {actorKinds.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label htmlFor="from">From (UTC)</Label><Input id="from" name="from" type="date" defaultValue={filters.from} /></div>
        <div className="space-y-1"><Label htmlFor="to">To (UTC)</Label><Input id="to" name="to" type="date" defaultValue={filters.to} /></div>
        <Button type="submit" variant="secondary">Apply</Button>
        <Button asChild variant="outline"><a href={`/app/audit/export?${query}`} download>{ai.audit.export}</a></Button>
      </form>
      {events.length === LIMIT ? <p className="text-muted-foreground text-xs">Showing the newest {LIMIT} entries. Narrow the filters to see older ones; the export holds up to 1,000.</p> : null}
      <DataTable
        resource="audit"
        emptyTitle="No entries match"
        columns={[
          { key: "when", label: "When" }, { key: "actor", label: "Actor", filter: true }, { key: "role", label: "Role", type: "code" },
          { key: "kind", label: "Human or AI", type: "code", filter: true }, { key: "action", label: "Action", type: "code", filter: true },
          { key: "record", label: "Record", type: "code", filter: true }, { key: "name", label: "Name" }, { key: "reason", label: "Reason" },
        ]}
        rows={events.map((e) => {
          const data = (e.after ?? e.before ?? {}) as { name?: string; title?: string };
          return {
            id: e.id, href: `/app/audit/${e.id}`,
            when: new Date(e.created_at).toLocaleString("sv-SE", { timeZone: ctx.workspace.timezone }),
            actor: e.actor_name ?? label(e.actor_kind), role: e.actor_role, kind: e.actor_kind, action: e.action,
            record: e.record_type, name: data.name ?? data.title, reason: e.reason,
          };
        })}
      />
    </div>
  );
}
