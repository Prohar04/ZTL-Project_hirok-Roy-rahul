import { SpendRestricted } from "@/components/analytics/restricted";
import { SimpleTable } from "@/components/analytics/simple-table";
import { Section, Stat } from "@/components/shared/section";
import { contractVsActual } from "@/lib/analytics/operations";
import { fetchAll } from "@/lib/analytics/queries";
import { compare, defaultRange } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

/** Shown on the vendor page. Owned by the spend module. */
export async function VendorSpendPanel({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (!canReadSpend(ctx.role)) return <SpendRestricted />;

  const ws = ctx.workspace.id;
  const base = ctx.workspace.base_currency;
  const now = today(ctx.workspace.timezone);
  const [records, orders, invoices, contracts] = await Promise.all([
    fetchAll((a, b) => ctx.db.from("spend_records").select("vendor_id, department_id, category, period, amount").eq("workspace_id", ws).eq("vendor_id", vendorId).order("period").order("id").range(a, b)),
    must(ctx.db.from("purchase_orders").select("id, number, description, status, base_total").eq("workspace_id", ws).eq("vendor_id", vendorId).order("created_at", { ascending: false }).limit(10)),
    must(ctx.db.from("invoices").select("id, number, invoice_date, base_amount, status").eq("workspace_id", ws).eq("vendor_id", vendorId).order("invoice_date", { ascending: false }).limit(10)),
    must(ctx.db.from("contracts").select("vendor_id, status, value, base_value, currency, effective_date, end_date").eq("workspace_id", ws).eq("vendor_id", vendorId)),
  ]);
  const spend = records.map((r) => ({ ...r, amount: Number(r.amount) }));
  const year = compare(spend, defaultRange(now));
  const [versus] = contractVsActual(contracts.map((c) => ({
    ...c, base_value: c.base_value !== null ? Number(c.base_value) : c.currency === base && c.value !== null ? Number(c.value) : null,
  })), spend, now);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Spend, last 12 months" value={formatMoney(year.total, base)} />
        <Stat label="Change on the year before" value={year.change === null ? "—" : `${year.change > 0 ? "+" : ""}${Math.round(year.change * 100)}%`} hint={year.change === null ? t.analytics.noPrevious : undefined} />
        <Stat label="Against contract value" value={versus ? formatMoney(versus.variance, base) : "—"} hint={versus ? `Over (under), ${versus.months} complete months` : t.spend.noContracts} />
      </div>
      <Section title={t.spend.nav.orders}>
        <SimpleTable currency={base} empty={t.spend.noOrders} columns={[
          { key: "number", label: "Order" }, { key: "description", label: "Description" }, { key: "status", label: "Status" }, { key: "amount", label: `Amount in ${base}`, type: "money" },
        ]} rows={orders.map((o) => ({ id: o.id, href: `/app/spend/orders/${o.id}`, number: o.number, description: o.description, status: label(o.status), amount: Number(o.base_total) }))} />
      </Section>
      <Section title={t.spend.nav.invoices}>
        <SimpleTable currency={base} empty={t.spend.noInvoices} columns={[
          { key: "number", label: "Invoice" }, { key: "date", label: "Date", type: "date" }, { key: "status", label: "Status" }, { key: "amount", label: `Amount in ${base}`, type: "money" },
        ]} rows={invoices.map((i) => ({ id: i.id, number: i.number, date: i.invoice_date, status: label(i.status), amount: Number(i.base_amount) }))} />
      </Section>
    </div>
  );
}
