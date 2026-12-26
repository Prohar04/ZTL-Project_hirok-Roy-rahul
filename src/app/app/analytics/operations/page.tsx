import type { Metadata } from "next";

import { DateFilter } from "@/components/analytics/date-filter";
import { SimpleTable } from "@/components/analytics/simple-table";
import { MonthChart } from "@/components/charts/month-chart";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section, Stat } from "@/components/shared/section";
import { durationStats, onboardingDays, riskTrend } from "@/lib/analytics/operations";
import { fetchAll } from "@/lib/analytics/queries";
import { rangeFrom } from "@/lib/analytics/range";
import { monthsBetween, total } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { addDays, daysBetween, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.analytics.nav.operations };

export default async function OperationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.analytics.nav.operations, eyebrow: t.analytics.title };
  if (ctx.role === "requester") return <><PageHeader {...header} /><EmptyState title={t.overview.internalOnly} /></>;

  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const range = rangeFrom(await searchParams, now);
  const base = ctx.workspace.base_currency;
  const money = canReadSpend(ctx.role);
  const [vendors, scores, history, assessments, actions, evidence, savings] = await Promise.all([
    fetchAll((a, b) => ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("risk_scores").select("vendor_id, score, computed_at").eq("workspace_id", ws).order("computed_at").order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("vendor_status_history").select("vendor_id, from_status, to_status, created_at").eq("workspace_id", ws).order("created_at").order("id").range(a, b)),
    fetchAll((a, b) => ctx.db.from("assessments").select("created_at, decided_at").eq("workspace_id", ws).not("decided_at", "is", null).order("id").range(a, b)),
    must(ctx.db.from("remediation_actions").select("id, title, due_date, status, finding:findings(title, vendor_id)").eq("workspace_id", ws).neq("status", "done").lt("due_date", now).order("due_date")),
    must(ctx.db.from("evidence_documents").select("id, title, vendor_id, expires_at").eq("workspace_id", ws).neq("status", "rejected").gte("expires_at", now).lte("expires_at", addDays(now, 90)).order("expires_at")),
    money ? fetchAll((a, b) => ctx.db.from("savings_records").select("id, vendor_id, title, savings, method, recorded_on").eq("workspace_id", ws)
      .gte("recorded_on", range.from).lte("recorded_on", range.to).order("recorded_on").order("id").range(a, b)) : Promise.resolve([]),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const trend = riskTrend(scores, monthsBetween(range.from, range.to < now ? range.to : now).slice(-36));
  const onboarding = durationStats(onboardingDays(history, range).map((d) => d.days));
  const assessing = durationStats(assessments.filter((a) => a.decided_at!.slice(0, 10) >= range.from && a.decided_at!.slice(0, 10) <= range.to).map((a) => daysBetween(a.created_at, a.decided_at!)));

  return (
    <div className="space-y-6">
      <PageHeader {...header}><DateFilter {...range} /></PageHeader>

      <Section title={t.analytics.riskTrend} description={t.analytics.riskTrendNote}>
        {trend.length ? (
          <div className="space-y-4">
            <MonthChart title={t.analytics.riskTrend} kind="line" labels={{ actual: "Average score" }} data={trend.map((p) => ({ month: p.month, actual: p.average }))} />
            <SimpleTable csv="risk-trend" empty="" columns={[{ key: "month", label: "Month" }, { key: "average", label: "Average score", type: "number" }, { key: "vendors", label: "Vendors scored", type: "number" }, { key: "high", label: "High or critical", type: "number" }]}
              rows={trend.map((p) => ({ id: p.month, month: p.month, average: p.average, vendors: p.vendors, high: p.highOrCritical }))} />
          </div>
        ) : <p className="text-muted-foreground text-sm">{t.analytics.noRisk}</p>}
      </Section>

      <Section title={t.analytics.cycle} description={t.analytics.cycleNote}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Stat label="Onboarding, request to approval" value={onboarding.median === null ? "—" : `${onboarding.median} days`} hint={`${onboarding.count} vendors measured${onboarding.average === null ? "" : `, average ${onboarding.average} days`}`} />
          <Stat label="Assessment, opened to decided" value={assessing.median === null ? "—" : `${assessing.median} days`} hint={`${assessing.count} assessments measured${assessing.average === null ? "" : `, average ${assessing.average} days`}`} />
        </div>
      </Section>

      <Section title={t.analytics.remediation}>
        <SimpleTable csv="overdue-remediation" empty={t.analytics.noRemediation}
          columns={[{ key: "action", label: "Action" }, { key: "finding", label: "Finding" }, { key: "vendor", label: "Vendor" }, { key: "due", label: "Due", type: "date" }, { key: "status", label: "Status" }]}
          rows={actions.map((a) => ({
            id: a.id, href: a.finding ? `/app/vendors/${a.finding.vendor_id}?tab=findings` : null, action: a.title, finding: a.finding?.title ?? "—",
            vendor: names.get(a.finding?.vendor_id ?? "") ?? "—", due: a.due_date, status: label(a.status),
          }))} />
      </Section>

      <Section title={t.analytics.evidence}>
        <SimpleTable csv="expiring-evidence" empty={t.analytics.noEvidence}
          columns={[{ key: "title", label: "Document" }, { key: "vendor", label: "Vendor" }, { key: "expires", label: "Expires", type: "date" }]}
          rows={evidence.map((e) => ({ id: e.id, href: `/app/evidence/${e.id}`, title: e.title, vendor: names.get(e.vendor_id) ?? "—", expires: e.expires_at }))} />
      </Section>

      {money ? (
        <Section title={t.analytics.savings} description={t.spend.savingsNote}
          action={<span className="text-sm tabular-nums">{formatMoney(total(savings.map((s) => ({ amount: Number(s.savings) }))), base)}</span>}>
          <SimpleTable currency={base} csv="savings" empty={t.spend.noSavings}
            columns={[{ key: "title", label: "Saving" }, { key: "vendor", label: "Vendor" }, { key: "saved", label: "Saved", type: "money" }, { key: "method", label: "Method" }, { key: "date", label: "Recorded", type: "date" }]}
            rows={savings.map((s) => ({ id: s.id, href: `/app/vendors/${s.vendor_id}`, title: s.title, vendor: names.get(s.vendor_id) ?? "—", saved: Number(s.savings), method: s.method, date: s.recorded_on }))} />
        </Section>
      ) : null}
    </div>
  );
}
