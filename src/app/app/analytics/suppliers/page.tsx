import type { Metadata } from "next";
import Link from "next/link";

import { DateFilter } from "@/components/analytics/date-filter";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { fetchAll, loadSpend } from "@/lib/analytics/queries";
import { rangeFrom } from "@/lib/analytics/range";
import { groupSpend, inRange } from "@/lib/analytics/spend";
import { scorecards } from "@/lib/analytics/suppliers";
import { can } from "@/lib/auth/permissions";
import { formatDate, today } from "@/lib/domain/dates";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.analytics.nav.suppliers };

const current = ["approved", "approved_with_conditions", "active", "under_review"];
const ratings = ["1", "2", "3", "4", "5"];

export default async function ScorecardsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.analytics.scorecards, eyebrow: t.analytics.title, description: t.analytics.scorecardsNote };
  if (ctx.role === "requester") return <><PageHeader {...header} /><EmptyState title={t.overview.internalOnly} /></>;

  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const range = rangeFrom(await searchParams, now);
  const money = canReadSpend(ctx.role);
  const [vendors, reviews, slas, incidents, spend] = await Promise.all([
    fetchAll((a, b) => ctx.db.from("vendor_overview").select("id, name, category, status, tier, score, level").eq("workspace_id", ws).order("name").order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("performance_reviews").select("vendor_id, period, quality, delivery, support").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("sla_metrics").select("vendor_id, period, breached").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("incidents").select("id, vendor_id, title, severity, status, occurred_on").eq("workspace_id", ws).order("occurred_on", { ascending: false }).order("id").range(a, b)),
    money ? loadSpend(ctx) : Promise.resolve([]),
  ]);

  const measured = new Set([...reviews, ...slas, ...incidents].map((r) => r.vendor_id));
  const listed = vendors.filter((v) => measured.has(v.id!) || current.includes(v.status!));
  const spendBy = new Map(groupSpend(inRange(spend, range), "vendor").map((g) => [g.key, g.amount]));
  const cards = scorecards(listed.map((v) => v.id!), reviews, slas, incidents, range);
  const rows = cards.map((card, i) => ({
    ...card, id: card.vendorId, href: `/app/vendors/${card.vendorId}`, name: listed[i].name, category: listed[i].category,
    level: listed[i].level, score: listed[i].score ?? undefined, spend: spendBy.get(card.vendorId) ?? 0, currency: ctx.workspace.base_currency,
  }));
  const columns: Column[] = [
    { key: "name", label: "Vendor" }, { key: "category", label: "Category", filter: true }, { key: "level", label: "Risk", type: "risk" },
    { key: "quality", label: "Quality", type: "number" }, { key: "delivery", label: "Delivery", type: "number" }, { key: "support", label: "Support", type: "number" },
    { key: "slaMet", label: "SLA met %", type: "number" }, { key: "slaBreaches", label: "SLA breaches", type: "number" }, { key: "incidents", label: "Incidents", type: "number" },
    ...(money ? [{ key: "spend", label: "Spend in period", type: "money" } as const] : []),
  ];

  const open = incidents.filter((i) => i.status === "open");
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const edit = can(ctx.role, "vendor.edit");
  const vendorField: Field = { name: "vendorId", label: "Vendor", type: "select", required: true, options: vendors.map((v) => ({ value: v.id!, label: v.name! })) };

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        <DateFilter {...range} />
      </PageHeader>
      {edit ? (
        <div className="flex flex-wrap gap-2">
          <ActionDialog trigger={t.analytics.addReview} title={t.analytics.addReview} url="/api/performance" values={{ type: "review" }} fields={[
            vendorField,
            { name: "period", label: "Period", type: "date", required: true, defaultValue: now },
            { name: "quality", label: "Quality (1 to 5)", type: "select", options: ratings, required: true },
            { name: "delivery", label: "Delivery (1 to 5)", type: "select", options: ratings, required: true },
            { name: "support", label: "Support (1 to 5)", type: "select", options: ratings, required: true },
            { name: "comment", label: "Comment", type: "textarea" },
          ]} />
          <ActionDialog trigger={t.analytics.logIncident} title={t.analytics.logIncident} url="/api/performance" values={{ type: "incident" }} variant="outline" fields={[
            vendorField,
            { name: "title", label: "What happened", required: true },
            { name: "severity", label: "Severity", type: "select", options: ["low", "medium", "high", "critical"], required: true },
            { name: "occurredOn", label: "Date", type: "date", required: true, defaultValue: now },
            { name: "description", label: "Detail", type: "textarea" },
          ]} />
          <ActionDialog trigger={t.analytics.addSla} title={t.analytics.addSla} url="/api/performance" values={{ type: "sla" }} variant="outline" fields={[
            vendorField,
            { name: "metric", label: "Measure", required: true },
            { name: "period", label: "Period", type: "date", required: true, defaultValue: now },
            { name: "target", label: "Target", type: "number", required: true },
            { name: "actual", label: "Actual", type: "number", required: true },
            { name: "breached", label: "This breached the agreement", type: "checkbox" },
          ]} />
        </div>
      ) : null}

      <DataTable resource="scorecards" columns={columns} rows={rows} />

      <Section title={t.analytics.incidents}>
        {open.length ? (
          <ul className="divide-y">
            {open.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={i.severity} />
                  <Link href={`/app/vendors/${i.vendor_id}`} className="font-medium underline-offset-4 hover:underline">{names.get(i.vendor_id)}</Link>
                  <span>{i.title}</span>
                  <span className="text-muted-foreground">{formatDate(i.occurred_on)}</span>
                </span>
                {edit ? <ActionButton url="/api/performance" method="PATCH" body={{ incidentId: i.id }}>{t.analytics.resolve}</ActionButton> : null}
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground text-sm">{t.analytics.noIncidents}</p>}
      </Section>
    </div>
  );
}
