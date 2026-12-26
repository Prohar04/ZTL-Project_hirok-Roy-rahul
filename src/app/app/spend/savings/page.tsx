import type { Metadata } from "next";

import { SpendRestricted } from "@/components/analytics/restricted";
import { ActionDialog } from "@/components/shared/action-dialog";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Stat } from "@/components/shared/section";
import { fetchAll } from "@/lib/analytics/queries";
import { total } from "@/lib/analytics/spend";
import { can } from "@/lib/auth/permissions";
import { today } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.spend.nav.savings };

export default async function SavingsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.spend.nav.savings, eyebrow: t.spend.title, description: t.spend.savingsNote };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const base = ctx.workspace.base_currency;
  const now = today(ctx.workspace.timezone);
  const [vendors, records] = await Promise.all([
    listVendors(ctx),
    fetchAll((a, b) => ctx.db.from("savings_records").select("*").eq("workspace_id", ctx.workspace.id).order("recorded_on", { ascending: false }).order("id").range(a, b)),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const sum = (list: typeof records) => total(list.map((r) => ({ amount: Number(r.savings) })));

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        {can(ctx.role, "spend.manage") ? (
          <ActionDialog trigger={t.spend.addSaving} title={t.spend.addSaving} url="/api/savings" fields={[
            { name: "vendorId", label: "Vendor", type: "select", required: true, options: vendors.map((v) => ({ value: v.id, label: v.name })) },
            { name: "title", label: "What was saved on", required: true },
            { name: "baseline", label: `Baseline in ${base}`, type: "number", required: true },
            { name: "achieved", label: `Achieved in ${base}`, type: "number", required: true },
            { name: "method", label: "How the baseline was set", type: "textarea", required: true },
            { name: "recordedOn", label: "Recorded on", type: "date", required: true, defaultValue: now },
          ]} />
        ) : null}
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label={`Savings in ${now.slice(0, 4)}`} value={formatMoney(sum(records.filter((r) => r.recorded_on.startsWith(now.slice(0, 4)))), base)} />
        <Stat label="All recorded savings" value={formatMoney(sum(records), base)} />
      </div>
      <DataTable
        resource="savings"
        emptyTitle={t.spend.noSavings}
        columns={[
          { key: "title", label: "Saving" }, { key: "vendor", label: "Vendor", filter: true },
          { key: "baseline", label: "Baseline", type: "money" }, { key: "achieved", label: "Achieved", type: "money" },
          { key: "savings", label: "Saved", type: "money" }, { key: "method", label: "Method" }, { key: "date", label: "Recorded", type: "date" },
        ]}
        rows={records.map((r) => ({
          id: r.id, href: `/app/vendors/${r.vendor_id}`, title: r.title, vendor: names.get(r.vendor_id) ?? "—", currency: base,
          baseline: Number(r.baseline), achieved: Number(r.achieved), savings: Number(r.savings), method: r.method, date: r.recorded_on,
        }))}
      />
    </div>
  );
}
