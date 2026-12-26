import type { Metadata } from "next";

import { SpendRestricted } from "@/components/analytics/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { CsvImport } from "@/components/spend/csv-import";
import { fetchAll } from "@/lib/analytics/queries";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.spend.nav.invoices };

export default async function InvoicesPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.spend.nav.invoices, eyebrow: t.spend.title };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const ws = ctx.workspace.id;
  const [vendors, invoices, orders] = await Promise.all([
    listVendors(ctx),
    fetchAll((a, b) => ctx.db.from("invoices").select("*").eq("workspace_id", ws).order("invoice_date", { ascending: false }).order("id").range(a, b)),
    must(ctx.db.from("purchase_orders").select("id, number").eq("workspace_id", ws).eq("status", "approved").order("number")),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const duplicates = invoices.filter((i) => i.duplicate_suspected);
  const manage = can(ctx.role, "spend.manage");

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        {manage ? (
          <>
            <CsvImport />
            <ActionButton url="/api/spend/import" body={{ operation: "invoices" }}>{`${t.spend.importInvoices} (simulation)`}</ActionButton>
            <ActionDialog trigger={t.spend.recordInvoice} title={t.spend.recordInvoice} url="/api/invoices" success="Recorded" fields={[
              { name: "vendorId", label: "Vendor", type: "select", required: true, options: vendors.map((v) => ({ value: v.id, label: v.name })) },
              { name: "poId", label: "Purchase order (optional)", type: "select", options: orders.map((o) => ({ value: o.id, label: o.number })) },
              { name: "number", label: "Invoice number", required: true },
              { name: "amount", label: "Amount", type: "number", required: true },
              { name: "currency", label: "Currency", required: true, defaultValue: ctx.workspace.base_currency },
              { name: "invoiceDate", label: "Invoice date", type: "date", required: true, defaultValue: today(ctx.workspace.timezone) },
            ]} />
          </>
        ) : null}
      </PageHeader>

      {duplicates.length ? (
        <Section title={t.spend.duplicates} description={t.spend.duplicatesHelp}>
          <ul className="divide-y">
            {duplicates.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span><span className="font-medium">{names.get(i.vendor_id)}</span> · {i.number} · {formatMoney(Number(i.amount), i.currency)} · {formatDate(i.invoice_date)}</span>
                {manage ? <ActionButton url={`/api/invoices/${i.id}`} method="PATCH" confirm="Count this invoice as spend? Do this only after checking it was not billed twice.">{t.spend.notDuplicate}</ActionButton> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <DataTable
        resource="invoices"
        emptyTitle={t.spend.noInvoices}
        columns={[
          { key: "number", label: "Invoice" },
          { key: "vendor", label: "Vendor", filter: true },
          { key: "date", label: "Date", type: "date" },
          { key: "amount", label: "Amount", type: "money", currencyKey: "currency" },
          { key: "base", label: `In ${ctx.workspace.base_currency}`, type: "money", currencyKey: "baseCurrency" },
          { key: "status", label: "Status", type: "status", filter: true },
          { key: "duplicate", label: "Possible duplicate", type: "bool" },
          { key: "offContract", label: "Off contract", type: "bool" },
          { key: "source", label: "Source", type: "code", filter: true },
        ]}
        rows={invoices.map((i) => ({
          id: i.id, href: `/app/vendors/${i.vendor_id}`, number: i.number, vendor: names.get(i.vendor_id) ?? "—", date: i.invoice_date,
          amount: Number(i.amount), currency: i.currency, base: Number(i.base_amount), baseCurrency: ctx.workspace.base_currency,
          status: i.status, duplicate: i.duplicate_suspected, offContract: i.off_contract, source: i.source,
        }))}
      />
    </div>
  );
}
