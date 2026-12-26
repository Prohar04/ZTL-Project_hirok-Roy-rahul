import type { Metadata } from "next";

import { SpendRestricted } from "@/components/analytics/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { SimulatedBadge } from "@/components/shared/badges";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Section, Stat } from "@/components/shared/section";
import { PurchaseOrderForm } from "@/components/spend/po-form";
import { fetchAll, loadSpend } from "@/lib/analytics/queries";
import { defaultRange, inRange, total } from "@/lib/analytics/spend";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.spend.title };

const closed = ["rejected", "suspended", "offboarding", "offboarded"];

export default async function PurchaseOrdersPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.spend.title, description: t.spend.description };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const ws = ctx.workspace.id;
  const base = ctx.workspace.base_currency;
  const [spend, vendors, orders, contracts, departments, rates, flagged] = await Promise.all([
    loadSpend(ctx),
    listVendors(ctx),
    fetchAll((a, b) => ctx.db.from("purchase_orders").select("*").eq("workspace_id", ws).order("created_at", { ascending: false }).order("id").range(a, b)),
    must(ctx.db.from("contracts").select("id, title, vendor_id").eq("workspace_id", ws).eq("status", "active").order("title")),
    must(ctx.db.from("departments").select("id, name").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("exchange_rates").select("currency").eq("workspace_id", ws).order("currency")),
    must(ctx.db.from("invoices").select("id").eq("workspace_id", ws).eq("status", "flagged")),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const pending = orders.filter((o) => o.status === "pending_approval");
  const manage = can(ctx.role, "spend.manage");

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        {manage ? (
          <PurchaseOrderForm
            vendors={vendors.filter((v) => !closed.includes(v.status)).map((v) => ({ id: v.id, name: v.name }))}
            contracts={contracts.map((c) => ({ id: c.id, name: c.title, vendorId: c.vendor_id }))}
            departments={departments}
            currencies={[...new Set([base, ...rates.map((r) => r.currency)])]}
          />
        ) : null}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Spend, last 12 months" value={formatMoney(total(inRange(spend, defaultRange(today(ctx.workspace.timezone)))), base, true)} />
        <Stat label="Orders awaiting approval" value={pending.length} hint={formatMoney(total(pending.map((o) => ({ amount: Number(o.base_total) }))), base)} />
        <Stat label="Flagged invoices" value={flagged.length} hint="Duplicate, off contract or over the order" />
      </div>

      <DataTable
        resource="purchase-orders"
        emptyTitle={t.spend.noOrders}
        columns={[
          { key: "number", label: "Order" },
          { key: "vendor", label: "Vendor", filter: true },
          { key: "description", label: "Description" },
          { key: "status", label: "Status", type: "status", filter: true },
          { key: "amount", label: "Amount", type: "money", currencyKey: "currency" },
          { key: "base", label: `In ${base}`, type: "money", currencyKey: "baseCurrency" },
          { key: "raised", label: "Raised", type: "date" },
          { key: "offContract", label: "Off contract", type: "bool" },
        ]}
        rows={orders.map((o) => ({
          id: o.id, href: `/app/spend/orders/${o.id}`, number: o.number, vendor: names.get(o.vendor_id) ?? "—", description: o.description,
          status: o.status, amount: Number(o.total), currency: o.currency, base: Number(o.base_total), baseCurrency: base,
          raised: o.created_at.slice(0, 10), offContract: o.off_contract,
        }))}
      />

      {manage ? (
        <Section title={t.spend.simulationTitle} description={t.spend.simulationBody} action={<SimulatedBadge />}>
          <div className="flex flex-wrap gap-2">
            <ActionButton url="/api/spend/import" body={{ operation: "vendors" }}>{t.spend.importVendors}</ActionButton>
            <ActionButton url="/api/spend/import" body={{ operation: "invoices" }}>{t.spend.importInvoices}</ActionButton>
            <ActionButton url="/api/spend/import" body={{ operation: "orders" }}>{t.spend.syncOrders}</ActionButton>
          </div>
        </Section>
      ) : null}
    </div>
  );
}
