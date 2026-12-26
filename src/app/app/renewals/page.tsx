import type { Metadata } from "next";

import { Restricted } from "@/components/contracts/restricted";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/section";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { must } from "@/lib/db";
import { daysBetween, toDate, today } from "@/lib/domain/dates";
import { contractsText } from "@/lib/i18n/contracts";
import { getContext } from "@/lib/tenancy/context";

import { RenewalCard, type RenewalItem } from "./_components/renewal-card";

export const metadata: Metadata = { title: contractsText.renewals.title };

const stages = [["upcoming", "Upcoming"], ["in_review", "In review"], ["decided", "Decided"]] as const;
const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function RenewalsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title={contractsText.renewals.title} />;
  const renewals = await must(
    ctx.db.from("renewals").select("*, contract:contracts!inner(title, base_value), vendor:vendors!inner(name)").eq("workspace_id", ctx.workspace.id).order("notice_deadline"),
  );
  const now = today(ctx.workspace.timezone);
  const items: RenewalItem[] = renewals.map((r) => ({
    ...r, title: r.contract.title, vendor: r.vendor.name, days: daysBetween(now, r.notice_deadline),
  }));
  const months = [...new Set(items.map((i) => i.notice_deadline.slice(0, 7)))];

  return (
    <div className="space-y-6">
      <PageHeader title={contractsText.renewals.title} description={contractsText.renewals.description} />
      {items.length ? (
        <Tabs defaultValue="pipeline">
          <TabsList>
            <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="table">Table</TabsTrigger>
          </TabsList>
          <TabsContent value="pipeline" className="grid gap-4 md:grid-cols-3">
            {stages.map(([stage, name]) => {
              const column = items.filter((i) => i.stage === stage);
              return (
                <section key={stage} aria-label={name} className="space-y-2">
                  <h2 className="font-heading border-b pb-1 text-lg">{name} <span className="text-muted-foreground text-sm">({column.length})</span></h2>
                  <ul className="space-y-2">{column.map((item) => <RenewalCard key={item.id} item={item} />)}</ul>
                </section>
              );
            })}
          </TabsContent>
          <TabsContent value="calendar" className="space-y-5">
            {months.map((key) => (
              <section key={key} className="space-y-2">
                <h2 className="font-heading text-lg">{month.format(toDate(`${key}-01`))}</h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {items.filter((i) => i.notice_deadline.startsWith(key)).map((item) => <RenewalCard key={item.id} item={item} />)}
                </ul>
              </section>
            ))}
          </TabsContent>
          <TabsContent value="table">
            <DataTable
              resource="renewals"
              rows={renewals.map((r, i) => ({
                id: r.id, href: `/app/renewals/${r.id}`, title: items[i].title, vendor: items[i].vendor, notice_deadline: r.notice_deadline,
                days: items[i].days, end_date: r.end_date, auto_renewal: r.auto_renewal, dates_verified: r.dates_verified, stage: r.stage, decision: r.decision,
              }))}
              columns={[
                { key: "title", label: "Contract" },
                { key: "vendor", label: "Vendor", filter: true },
                { key: "notice_deadline", label: "Notice by", type: "date" },
                { key: "days", label: "Days left", type: "number" },
                { key: "end_date", label: "Ends", type: "date" },
                { key: "auto_renewal", label: "Auto-renews", type: "bool" },
                { key: "dates_verified", label: "Dates verified", type: "bool" },
                { key: "stage", label: "Stage", type: "status", filter: true },
                { key: "decision", label: "Decision", type: "code", filter: true },
              ]}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <EmptyState title="No renewals tracked" description="A renewal appears once a contract has an end date." />
      )}
    </div>
  );
}
