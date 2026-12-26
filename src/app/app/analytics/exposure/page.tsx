import type { Metadata } from "next";
import Link from "next/link";

import { DateFilter } from "@/components/analytics/date-filter";
import { SimpleTable } from "@/components/analytics/simple-table";
import { RankChart } from "@/components/charts/rank-chart";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section, Stat } from "@/components/shared/section";
import { concentrationOf } from "@/lib/analytics/concentration";
import { loadSpend, loadSupply } from "@/lib/analytics/queries";
import { rangeFrom } from "@/lib/analytics/range";
import { inRange } from "@/lib/analytics/spend";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { t } from "@/lib/i18n/analytics";
import { label } from "@/lib/i18n/en";
import { canReadSpend } from "@/lib/spend/access";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: t.analytics.nav.exposure };

export default async function ExposurePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = { title: t.analytics.nav.exposure, eyebrow: t.analytics.title };
  if (ctx.role === "requester") return <><PageHeader {...header} /><EmptyState title={t.overview.internalOnly} /></>;

  const now = today(ctx.workspace.timezone);
  const range = rangeFrom(await searchParams, now);
  const base = ctx.workspace.base_currency;
  const money = canReadSpend(ctx.role);
  const [spend, [vendors, relationships], renewals] = await Promise.all([
    money ? loadSpend(ctx) : Promise.resolve([]),
    loadSupply(ctx),
    must(ctx.db.from("renewals").select("id, notice_deadline, auto_renewal, vendor_id, contract:contracts(title, value, base_value, currency)")
      .eq("workspace_id", ctx.workspace.id).neq("stage", "decided").gte("notice_deadline", now).lte("notice_deadline", addDays(now, 180)).order("notice_deadline")),
  ]);
  const result = concentrationOf(inRange(spend, range), vendors, relationships);
  const names = new Map(vendors.map((v) => [v.id, v.name]));

  return (
    <div className="space-y-6">
      <PageHeader {...header}><DateFilter {...range} /></PageHeader>

      <Section title={t.analytics.concentration} description={money ? t.analytics.hhiNote : t.restricted.body}>
        {money && result.topVendors.length ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label="Top five vendors' share" value={`${Math.round(result.topFiveShare * 100)}%`} />
              <Stat label="Concentration index" value={result.hhi.toLocaleString("en-US")} hint={result.hhi > 2500 ? "Highly concentrated" : result.hhi > 1500 ? "Moderately concentrated" : "Not concentrated"} />
            </div>
            <RankChart title="Spend with the largest vendors" currency={base} data={result.topVendors.slice(0, 8).map((v) => ({ label: v.name, amount: v.amount }))} />
            <SimpleTable currency={base} csv="vendor-concentration" empty="" columns={[{ key: "name", label: "Vendor" }, { key: "amount", label: "Spend", type: "money" }, { key: "share", label: "Share", type: "percent" }]}
              rows={result.topVendors.map((v) => ({ id: v.vendorId, href: `/app/vendors/${v.vendorId}`, name: v.name, amount: v.amount, share: v.share }))} />
          </div>
        ) : money ? <p className="text-muted-foreground text-sm">No spend in this period.</p> : null}
      </Section>

      <Section title={t.analytics.singleSource}>
        <SimpleTable currency={base} csv="single-source" empty={t.analytics.noSingleSource}
          columns={[{ key: "name", label: "Vendor" }, { key: "tier", label: "Tier" }, ...(money ? [{ key: "spend", label: "Spend in period", type: "money" } as const] : [])]}
          rows={result.singleSource.map((v) => ({ id: v.vendorId, href: `/app/vendors/${v.vendorId}`, name: v.name, tier: label(v.tier), spend: v.spend }))} />
      </Section>

      <Section title={t.analytics.shared}>
        {result.sharedProviders.length ? (
          <ul className="divide-y">
            {result.sharedProviders.map((p) => (
              <li key={p.name} className="space-y-1 py-2 text-sm">
                <p><span className="font-medium">{p.name}</span> <span className="text-muted-foreground">· {p.relationships.map((r) => label(r)).join(", ")} of {p.vendors.length} vendors</span></p>
                <p className="flex flex-wrap gap-x-3">
                  {p.vendors.map((v) => <Link key={v.id} href={`/app/vendors/${v.id}`} className="underline underline-offset-4">{v.name}</Link>)}
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground text-sm">{t.analytics.noShared}</p>}
      </Section>

      <Section title={t.analytics.renewal} description={t.analytics.renewalNote}>
        <SimpleTable currency={base} csv="renewal-exposure" empty={t.analytics.noRenewal}
          columns={[{ key: "contract", label: "Contract" }, { key: "vendor", label: "Vendor" }, { key: "deadline", label: "Notice by", type: "date" }, { key: "renews", label: "Auto-renews" }, { key: "value", label: `Annual value in ${base}`, type: "money" }]}
          rows={renewals.map((r) => ({
            id: r.id, href: `/app/renewals/${r.id}`, contract: r.contract?.title ?? "—", vendor: names.get(r.vendor_id) ?? "—", deadline: r.notice_deadline,
            renews: r.auto_renewal ? "Yes" : "No",
            value: r.contract?.base_value != null ? Number(r.contract.base_value) : r.contract?.currency === base && r.contract.value != null ? Number(r.contract.value) : null,
          }))} />
      </Section>
    </div>
  );
}
