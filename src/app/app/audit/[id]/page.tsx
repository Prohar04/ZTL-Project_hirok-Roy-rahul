import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { ai } from "@/lib/i18n/ai";
import { label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Audit entry" };

const show = (value: unknown) => (value === null || value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value));

export default async function AuditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [event] = await must(ctx.db.from("audit_events").select("*").eq("workspace_id", ctx.workspace.id).eq("id", id));
  if (!event) notFound();
  const before = (event.before ?? {}) as Record<string, unknown>;
  const after = (event.after ?? {}) as Record<string, unknown>;
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => key !== "updated_at" && show(before[key]) !== show(after[key]))
    .sort();

  return (
    <div className="space-y-6">
      <PageHeader title={`${label(event.action)}: ${label(event.record_type)}`} eyebrow={<Link href="/app/audit">{ai.audit.title}</Link>} />
      <Section title="Entry">
        <Facts
          columns={3}
          items={[
            ["When", formatDate(event.created_at, ctx.workspace.timezone)], ["Actor", event.actor_name], ["Role", event.actor_role ? label(event.actor_role) : null],
            ["Human or AI", label(event.actor_kind)], ["Record ID", event.record_id], ["Reason", event.reason],
          ]}
        />
      </Section>
      <Section title="Before and after">
        {changed.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Field</TableHead><TableHead>Before</TableHead><TableHead>After</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {changed.map((key) => (
                  <TableRow key={key}>
                    <TableCell className="font-medium">{label(key)}</TableCell>
                    <TableCell className="max-w-xs break-all whitespace-pre-wrap">{show(before[key])}</TableCell>
                    <TableCell className="max-w-xs break-all whitespace-pre-wrap">{show(after[key])}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState title="No field changed" />
        )}
      </Section>
    </div>
  );
}
