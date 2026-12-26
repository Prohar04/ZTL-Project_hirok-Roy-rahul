import type { Metadata } from "next";

import { SpendRestricted } from "@/components/analytics/restricted";
import { SimpleTable } from "@/components/analytics/simple-table";
import { ActionDialog } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { contractVsActual } from "@/lib/analytics/operations";
import { fetchAll, loadSpend } from "@/lib/analytics/queries";
import { total } from "@/lib/analytics/spend";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.spend.nav.budgets };

export default async function BudgetsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.spend.nav.budgets, eyebrow: t.spend.title };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const ws = ctx.workspace.id;
  const base = ctx.workspace.base_currency;
  const now = today(ctx.workspace.timezone);
  const year = Number(now.slice(0, 4));
  const [spend, vendors, departments, budgets, orders, contracts, rates] = await Promise.all([
    loadSpend(ctx),
    listVendors(ctx),
    must(ctx.db.from("departments").select("id, name").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("budgets").select("department_id, amount").eq("workspace_id", ws).eq("fiscal_year", year)),
    fetchAll((a, b) => ctx.db.from("purchase_orders").select("department_id, base_total").eq("workspace_id", ws)
      .in("status", ["pending_approval", "approved"]).gte("created_at", `${year}-01-01`).order("id").range(a, b)),
    must(ctx.db.from("contracts").select("vendor_id, status, value, base_value, currency, effective_date, end_date").eq("workspace_id", ws)),
    must(ctx.db.from("exchange_rates").select("id, currency, rate_to_base, rate_date").eq("workspace_id", ws).order("rate_date", { ascending: false }).order("currency").limit(50)),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const thisYear = spend.filter((s) => s.period.startsWith(String(year)));
  const rows = departments.map((d) => {
    const budget = budgets.find((b) => b.department_id === d.id);
    const actual = total(thisYear.filter((s) => s.department_id === d.id));
    const committed = total(orders.filter((o) => o.department_id === d.id).map((o) => ({ amount: Number(o.base_total) })));
    const amount = budget ? Number(budget.amount) : null;
    return { id: d.id, department: d.name, budget: amount, actual, committed, remaining: amount === null ? null : Math.round((amount - actual) * 100) / 100, used: amount ? actual / amount : null };
  });
  const compared = contractVsActual(contracts.map((c) => ({
    ...c, base_value: c.base_value !== null ? Number(c.base_value) : c.currency === base && c.value !== null ? Number(c.value) : null,
  })), spend, now);
  const manage = can(ctx.role, "spend.manage");

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        {manage ? (
          <>
            <ActionDialog trigger={t.spend.addRate} title={t.spend.addRate} url="/api/spend/rates" variant="outline" fields={[
              { name: "currency", label: "Currency code", required: true },
              { name: "rate", label: `One unit in ${base}`, type: "number", required: true },
              { name: "date", label: "Rate date", type: "date", required: true, defaultValue: now },
            ]} />
            <ActionDialog trigger={t.spend.setBudget} title={t.spend.setBudget} url="/api/budgets" fields={[
              { name: "departmentId", label: "Department", type: "select", required: true, options: departments.map((d) => ({ value: d.id, label: d.name })) },
              { name: "fiscalYear", label: "Calendar year", type: "number", required: true, defaultValue: year },
              { name: "amount", label: `Amount in ${base}`, type: "number", required: true },
            ]} />
          </>
        ) : null}
      </PageHeader>

      <Section title={`${t.spend.budgets}, ${year}`} description={t.spend.budgetNote}>
        <SimpleTable currency={base} csv={`budgets-${year}`} empty={t.spend.noBudgets} columns={[
          { key: "department", label: "Department" }, { key: "budget", label: "Budget", type: "money" }, { key: "actual", label: "Actual", type: "money" },
          { key: "committed", label: "Committed", type: "money" }, { key: "remaining", label: "Budget less actual", type: "money" }, { key: "used", label: "Used", type: "percent" },
        ]} rows={rows} />
      </Section>

      <Section title={t.spend.contracts} description={t.spend.contractsNote}>
        <SimpleTable currency={base} csv="contract-versus-actual" empty={t.spend.noContracts} columns={[
          { key: "vendor", label: "Vendor" }, { key: "months", label: "Months compared", type: "number" }, { key: "expected", label: "Contract value for those months", type: "money" },
          { key: "actual", label: "Actual spend", type: "money" }, { key: "variance", label: "Over (under)", type: "money" },
        ]} rows={compared.sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance)).map((c) => ({
          id: c.vendorId, href: `/app/vendors/${c.vendorId}`, vendor: names.get(c.vendorId) ?? "—", months: c.months, expected: c.expected, actual: c.actual, variance: c.variance,
        }))} />
      </Section>

      <Section title={t.spend.rates}>
        <SimpleTable empty="Only the base currency is in use." columns={[
          { key: "currency", label: "Currency" }, { key: "rate", label: `One unit in ${base}`, type: "number" }, { key: "date", label: "Date", type: "date" },
        ]} rows={rates.map((r) => ({ id: r.id, currency: r.currency, rate: Number(r.rate_to_base), date: r.rate_date }))} />
      </Section>
    </div>
  );
}
