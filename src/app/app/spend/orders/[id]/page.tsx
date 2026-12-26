import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { SpendRestricted } from "@/components/analytics/restricted";
import { SimpleTable } from "@/components/analytics/simple-table";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Purchase order" };

export default async function PurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (!canReadSpend(ctx.role)) return <><PageHeader title="Purchase order" /><SpendRestricted /></>;
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const ws = ctx.workspace.id;
  const order = await must(ctx.db.from("purchase_orders").select("*").eq("workspace_id", ws).eq("id", id.data).maybeSingle());
  if (!order) notFound();
  const [items, invoices, requests, vendor, staff, department] = await Promise.all([
    must(ctx.db.from("purchase_order_items").select("*").eq("workspace_id", ws).eq("po_id", order.id).order("created_at")),
    must(ctx.db.from("invoices").select("id, number, invoice_date, base_amount, status").eq("workspace_id", ws).eq("po_id", order.id).order("invoice_date")),
    must(ctx.db.from("approval_requests").select("id, status, conditions, steps:approval_steps(id, group_no, label, role, status, comment, decided_by, decided_at, due_date)")
      .eq("workspace_id", ws).eq("subject_type", "purchase_order").eq("subject_id", order.id).order("created_at")),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).eq("id", order.vendor_id).single()),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws)),
    must(ctx.db.from("departments").select("id, name").eq("workspace_id", ws)),
  ]);
  const person = (staffId: string | null) => staff.find((s) => s.id === staffId)?.name ?? "—";
  const base = ctx.workspace.base_currency;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={order.number} title={order.description}>
        <StatusBadge status={order.status} />
      </PageHeader>
      <Section title="Order">
        <Facts columns={3} items={[
          ["Vendor", <Link key="v" href={`/app/vendors/${vendor.id}`} className="underline underline-offset-4">{vendor.name}</Link>],
          ["Amount", formatMoney(Number(order.total), order.currency)],
          [`In ${base}`, formatMoney(Number(order.base_total), base)],
          ["Exchange rate", `${Number(order.fx_rate)} on ${formatDate(order.fx_date)}`],
          ["Requested by", person(order.requested_by)],
          ["Department", department.find((d) => d.id === order.department_id)?.name],
          ["Raised", formatDate(order.created_at.slice(0, 10))],
          ["Off contract", order.off_contract ? "Yes" : "No"],
          ["Contract", order.contract_id ? <Link key="c" href={`/app/contracts/${order.contract_id}`} className="underline underline-offset-4">Open contract</Link> : null],
        ]} />
      </Section>
      <Section title="Lines">
        <SimpleTable currency={order.currency} empty="No lines." columns={[
          { key: "description", label: "Description" }, { key: "quantity", label: "Quantity", type: "number" },
          { key: "unit_price", label: "Unit price", type: "money" }, { key: "amount", label: "Amount", type: "money" },
        ]} rows={items.map((i) => ({ id: i.id, description: i.description, quantity: Number(i.quantity), unit_price: Number(i.unit_price), amount: Number(i.amount) }))} />
      </Section>
      <Section title={t.spend.approvalTitle} action={requests.some((r) => r.status === "pending") ? <Button asChild size="sm" variant="outline"><Link href="/app/tasks">{t.spend.decide}</Link></Button> : null}>
        {requests.length ? requests.map((request) => (
          <ol key={request.id} className="space-y-3">
            {[...request.steps].sort((a, b) => a.group_no - b.group_no).map((step) => (
              <li key={step.id} className="flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge status={step.status} />
                <span className="font-medium">{step.label}</span>
                <span className="text-muted-foreground">
                  {label(step.role)}
                  {step.decided_by ? ` · ${person(step.decided_by)}, ${formatDate(step.decided_at?.slice(0, 10))}` : step.due_date ? ` · due ${formatDate(step.due_date)}` : ""}
                  {step.comment ? ` · “${step.comment}”` : ""}
                </span>
              </li>
            ))}
            {request.conditions ? <li className="text-sm">Conditions: {request.conditions}</li> : null}
          </ol>
        )) : <p className="text-muted-foreground text-sm">{t.spend.noApproval}</p>}
      </Section>
      <Section title="Invoices against this order">
        <SimpleTable currency={base} empty={t.spend.noInvoices} columns={[
          { key: "number", label: "Invoice" }, { key: "date", label: "Date", type: "date" },
          { key: "amount", label: `Amount in ${base}`, type: "money" }, { key: "status", label: "Status" },
        ]} rows={invoices.map((i) => ({ id: i.id, number: i.number, date: i.invoice_date, amount: Number(i.base_amount), status: label(i.status) }))} />
      </Section>
    </div>
  );
}
