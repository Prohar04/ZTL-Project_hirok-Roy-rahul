import type { Metadata } from "next";

import { DateFilter } from "@/components/analytics/date-filter";
import { SpendRestricted } from "@/components/analytics/restricted";
import { SimpleTable, type SimpleColumn } from "@/components/analytics/simple-table";
import { MonthChart } from "@/components/charts/month-chart";
import { RankChart } from "@/components/charts/rank-chart";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section, Stat } from "@/components/shared/section";
import { loadSpend } from "@/lib/analytics/queries";
import { rangeFrom } from "@/lib/analytics/range";
import { compare, forecast, groupSpend, inRange, monthlySeries, monthOf, previousRange, type Group } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.analytics.title };

const columns = (first: string): SimpleColumn[] => [{ key: "name", label: first }, { key: "amount", label: "Spend", type: "money" }, { key: "share", label: "Share", type: "percent" }];
const rowsOf = (groups: Group[], href: (g: Group) => string) => groups.map((g) => ({ id: g.key || "none", href: href(g), name: g.label, amount: g.amount, share: g.share }));

export default async function SpendAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.analytics.title, description: t.analytics.spendDescription };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const now = today(ctx.workspace.timezone);
  const range = rangeFrom(await searchParams, now);
  const base = ctx.workspace.base_currency;
  const [spend, vendors, departments] = await Promise.all([
    loadSpend(ctx),
    listVendors(ctx),
    must(ctx.db.from("departments").select("id, name").eq("workspace_id", ctx.workspace.id)),
  ]);
  const selected = inRange(spend, range);
  const change = compare(spend, range);
  const previous = previousRange(range);
  const categories = groupSpend(selected, "category");
  const byDepartment = groupSpend(selected, "department", new Map(departments.map((d) => [d.id, d.name])));
  const byVendor = groupSpend(selected, "vendor", new Map(vendors.map((v) => [v.id, v.name])));
  const projected = forecast(spend, now);
  const history = groupSpend(spend.filter((s) => monthOf(s.period) < monthOf(now)), "month").slice(-12);

  return (
    <div className="space-y-6">
      <PageHeader {...header}><DateFilter {...range} /></PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Spend in period" value={formatMoney(change.total, base)} hint={`${formatDate(range.from)} to ${formatDate(range.to)}`} />
        <Stat label="Period before" value={change.previousTotal === null ? "—" : formatMoney(change.previousTotal, base)} hint={`${formatDate(previous.from)} to ${formatDate(previous.to)}`} />
        <Stat label="Change" value={change.change === null ? "—" : `${change.change > 0 ? "+" : ""}${Math.round(change.change * 100)}%`} hint={change.change === null ? t.analytics.noPrevious : undefined} />
      </div>

      {selected.length ? (
        <>
          <Section title="Spend by month">
            <MonthChart title="Spend by month" currency={base} data={monthlySeries(spend, range)} labels={{ actual: "Selected period", previous: "Period before" }} />
          </Section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title={t.analytics.byCategory}>
              <div className="space-y-4">
                <RankChart title={t.analytics.byCategory} currency={base} data={categories.slice(0, 8)} />
                <SimpleTable currency={base} csv="spend-by-category" empty="" columns={columns("Category")} rows={rowsOf(categories, (g) => `/app/vendors?q=${encodeURIComponent(g.key)}`)} />
              </div>
            </Section>
            <Section title={t.analytics.byDepartment}>
              <div className="space-y-4">
                <RankChart title={t.analytics.byDepartment} currency={base} data={byDepartment.slice(0, 8)} />
                <SimpleTable currency={base} csv="spend-by-department" empty="" columns={columns("Department")} rows={rowsOf(byDepartment, () => "/app/spend/budgets")} />
              </div>
            </Section>
          </div>
          <Section title={t.analytics.byVendor}>
            <SimpleTable currency={base} csv="spend-by-vendor" empty="" columns={columns("Vendor")} rows={rowsOf(byVendor, (g) => `/app/vendors/${g.key}`)} />
          </Section>
        </>
      ) : <EmptyState title="No spend in this period" description="Choose other dates, or record invoices under Procurement and Spend." />}

      <Section title={t.analytics.forecast} description={projected ? t.analytics.forecastAssumptions(projected.basedOn) : t.analytics.forecastUnavailable}>
        {projected ? (
          <div className="space-y-4">
            <MonthChart title={t.analytics.forecast} currency={base} labels={{ actual: "Recorded", forecast: "Forecast" }}
              data={[...history.map((h) => ({ month: h.key, actual: h.amount })), ...projected.points.map((p) => ({ month: p.month, forecast: p.amount }))]} />
            <SimpleTable currency={base} csv="spend-forecast" empty="" columns={[{ key: "month", label: "Month" }, { key: "amount", label: "Forecast", type: "money" }]}
              rows={projected.points.map((p) => ({ id: p.month, month: p.month, amount: p.amount }))} />
          </div>
        ) : null}
      </Section>
    </div>
  );
}
