import type { Metadata } from "next";
import Link from "next/link";

import { StartAssessment } from "@/components/risk/start-assessment";
import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/badges";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { addDays, formatDate, today } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import { getContext } from "@/lib/tenancy/context";

import { HeatMap } from "./_components/heat-map";

export const metadata: Metadata = { title: risk.assessments.title };

const columns: Column[] = [
  { key: "name", label: "Vendor" },
  { key: "tier", label: "Tier", type: "code", filter: true },
  { key: "level", label: "Risk", type: "risk", filter: true },
  { key: "open_findings", label: "Open findings", type: "number" },
  { key: "status", label: "Status", type: "status", filter: true },
  { key: "next_review_date", label: "Next review", type: "date" },
];

export default async function AssessmentsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = <PageHeader title={risk.assessments.title} description={risk.assessments.description} />;
  if (ctx.role === "requester") return <div className="space-y-6">{header}<EmptyState title={risk.restricted} /></div>;

  const [vendors, assessments] = await Promise.all([
    must(ctx.db.from("vendor_overview").select("id, name, tier, level, score, open_findings, status, next_review_date").eq("workspace_id", ctx.workspace.id).order("score", { ascending: false, nullsFirst: false })),
    must(ctx.db.from("assessments").select("id, title, status, trigger, due_date, decision, vendors(name)").eq("workspace_id", ctx.workspace.id).order("status").order("due_date").limit(100)),
  ]);
  const manage = can(ctx.role, "assessment.manage");
  const horizon = addDays(today(ctx.workspace.timezone), 30);
  const current = vendors.filter((v) => !["rejected", "offboarded"].includes(v.status!));
  const due = current.filter((v) => v.next_review_date && v.next_review_date <= horizon).sort((a, b) => a.next_review_date!.localeCompare(b.next_review_date!));

  return (
    <div className="space-y-6">
      <PageHeader title={risk.assessments.title} description={risk.assessments.description}>
        {manage ? <StartAssessment vendors={current.map((v) => ({ id: v.id!, name: v.name! }))} /> : null}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={risk.assessments.heatMap} description={risk.assessments.heatMapHint}>
          <HeatMap vendors={current} />
        </Section>
        <Section title={risk.assessments.reviews} description={risk.assessments.reviewsHint}>
          {due.length ? (
            <ul className="max-h-64 divide-y overflow-y-auto text-sm">
              {due.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <Link className="underline-offset-4 hover:underline" href={`/app/vendors/${v.id}`}>{v.name}</Link>
                    <span className="text-muted-foreground"> · {formatDate(v.next_review_date)}</span>
                  </span>
                  {manage ? <ActionButton url="/api/assessments" body={{ vendorId: v.id, title: `Periodic review: ${v.name}`, trigger: "schedule" }}>Start review</ActionButton> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={risk.assessments.noReviews} />
          )}
        </Section>
      </div>

      <Section title={risk.assessments.list}>
        {assessments.length ? (
          <div className="max-h-96 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>{["Assessment", "Vendor", "Trigger", "Status", "Due"].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow>
              </TableHeader>
              <TableBody>
                {assessments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium whitespace-normal"><Link className="underline-offset-4 hover:underline" href={`/app/assessments/${a.id}`}>{a.title}</Link></TableCell>
                    <TableCell>{a.vendors?.name}</TableCell>
                    <TableCell>{label(a.trigger)}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                    <TableCell>{formatDate(a.due_date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState title={risk.assessments.noAssessments} />
        )}
      </Section>

      <section id="portfolio" className="space-y-3">
        <h2 className="font-heading text-lg">{risk.assessments.portfolio}</h2>
        <DataTable resource="risk-portfolio" columns={columns} rows={vendors.map((v) => ({ ...v, id: v.id!, href: `/app/vendors/${v.id}` }))} />
      </section>
    </div>
  );
}
