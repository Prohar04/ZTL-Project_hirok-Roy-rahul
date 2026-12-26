import type { Metadata } from "next";
import Link from "next/link";

import { SpendRestricted } from "@/components/analytics/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { convert, formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";
import { canReadSpend } from "@/lib/spend/access";
import { listVendors } from "@/lib/spend/options";
import { annualised, rateFor } from "@/lib/spend/rules";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.spend.nav.quotes };

export default async function QuotesPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.spend.nav.quotes, eyebrow: t.spend.title, description: t.spend.quoteNote };
  if (!canReadSpend(ctx.role)) return <><PageHeader {...header} /><SpendRestricted /></>;

  const ws = ctx.workspace.id;
  const base = ctx.workspace.base_currency;
  const now = today(ctx.workspace.timezone);
  const [vendors, quotes, rates] = await Promise.all([
    listVendors(ctx),
    must(ctx.db.from("quotes").select("*").eq("workspace_id", ws).order("request_title").order("created_at")),
    must(ctx.db.from("exchange_rates").select("currency, rate_to_base, rate_date").eq("workspace_id", ws)),
  ]);
  const names = new Map(vendors.map((v) => [v.id, v.name]));
  const manage = can(ctx.role, "spend.manage");
  const perYear = (q: (typeof quotes)[number]) => {
    const fx = rateFor(rates, q.currency, base, now);
    return fx ? annualised(convert(Number(q.amount), fx.rate), q.term_months) : null;
  };
  const requests = [...new Set(quotes.map((q) => q.request_title))];

  return (
    <div className="space-y-6">
      <PageHeader {...header}>
        {manage ? (
          <ActionDialog trigger={t.spend.addQuote} title={t.spend.addQuote} url="/api/quotes" fields={[
            { name: "requestTitle", label: "Request", required: true, help: "Quotes with the same request name are compared." },
            { name: "vendorId", label: "Vendor", type: "select", required: true, options: vendors.map((v) => ({ value: v.id, label: v.name })) },
            { name: "amount", label: "Total amount over the term", type: "number", required: true },
            { name: "currency", label: "Currency", required: true, defaultValue: base },
            { name: "termMonths", label: "Term in months", type: "number", required: true, defaultValue: 12 },
            { name: "validUntil", label: "Valid until", type: "date" },
            { name: "notes", label: "Notes", type: "textarea" },
          ]} />
        ) : null}
      </PageHeader>
      {requests.length ? requests.map((title) => {
        const group = quotes.filter((q) => q.request_title === title);
        const prices = group.map(perYear).filter((p) => p !== null);
        const lowest = prices.length > 1 ? Math.min(...prices) : null;
        return (
          <Section key={title} title={title}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead><TableHead className="text-right">Quoted</TableHead><TableHead className="text-right">Term</TableHead>
                    <TableHead className="text-right">Per year in {base}</TableHead><TableHead>Valid until</TableHead><TableHead>Notes</TableHead><TableHead><span className="sr-only">Selection</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.map((q) => {
                    const price = perYear(q);
                    return (
                      <TableRow key={q.id}>
                        <TableCell><Link href={`/app/vendors/${q.vendor_id}`} className="underline-offset-4 hover:underline">{names.get(q.vendor_id)}</Link></TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(Number(q.amount), q.currency)}</TableCell>
                        <TableCell className="text-right tabular-nums">{q.term_months} months</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {price === null ? "No rate" : formatMoney(price, base)}
                          {price !== null && price === lowest ? <Badge variant="outline" className="ml-2">Lowest</Badge> : null}
                        </TableCell>
                        <TableCell>{formatDate(q.valid_until)}{q.valid_until && q.valid_until < now ? " (expired)" : ""}</TableCell>
                        <TableCell className="max-w-60 whitespace-normal">{q.notes ?? "—"}</TableCell>
                        <TableCell className="text-right">
                          {q.selected ? <Badge>{t.spend.selected}</Badge> : manage ? <ActionButton url={`/api/quotes/${q.id}`}>{t.spend.select}</ActionButton> : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Section>
        );
      }) : <EmptyState title={t.spend.noQuotes} />}
    </div>
  );
}
