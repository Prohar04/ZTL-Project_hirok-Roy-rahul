import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { VendorContractsPanel } from "@/components/contracts/vendor-contracts-panel";
import { VendorQuestionnairesPanel } from "@/components/questionnaires/vendor-questionnaires-panel";
import { VendorRiskPanel } from "@/components/risk/vendor-risk-panel";
import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/section";
import { VendorSpendPanel } from "@/components/spend/vendor-spend-panel";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { must } from "@/lib/db";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

import { DetailsTab } from "./_components/details-tab";
import { OffboardingTab } from "./_components/offboarding-tab";
import { OverviewTab } from "./_components/overview-tab";

const t = vendorsText.vendors;
export const metadata: Metadata = { title: "Vendor" };

const tabs = [
  "overview",
  "details",
  "risk",
  "questionnaires",
  "contracts",
  "spend",
  "offboarding",
] as const;
const panels = {
  risk: VendorRiskPanel,
  questionnaires: VendorQuestionnairesPanel,
  contracts: VendorContractsPanel,
  spend: VendorSpendPanel,
};

export default async function VendorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await getContext();
  if (!ctx) return null;
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const rows = await must(
    ctx.db
      .from("vendor_overview")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .eq("id", id)
      .limit(1),
  );
  const vendor = rows[0];
  if (!vendor) notFound();

  const requester = ctx.role === "requester";
  const current = tabs.find((name) => name === tab) ?? "overview";
  const restricted = requester && current !== "overview";
  const Panel = current in panels ? panels[current as keyof typeof panels] : null;

  return (
    <div className="space-y-6">
      <PageHeader title={vendor.name!} eyebrow={vendor.category} description={vendor.description}>
        <StatusBadge status={vendor.status} />
        {vendor.tier ? <Badge variant="outline">{label(vendor.tier)} tier</Badge> : null}
        {requester ? null : <RiskBadge level={vendor.level} score={vendor.score} />}
      </PageHeader>

      <nav aria-label="Vendor sections" className="flex gap-1 overflow-x-auto border-b">
        {tabs
          .filter((name) => !requester || name === "overview")
          .map((name) => (
            <Link
              key={name}
              href={`/app/vendors/${id}?tab=${name}`}
              aria-current={current === name ? "page" : undefined}
              className="border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
            >
              {t.tabs[name]}
            </Link>
          ))}
      </nav>

      {restricted ? (
        <EmptyState title={t.tabs[current]} description={t.restricted} />
      ) : (
        <Suspense key={current} fallback={<Skeleton className="h-64 w-full" />}>
          {Panel ? <Panel vendorId={id} /> : null}
          {current === "overview" ? <OverviewTab vendorId={id} /> : null}
          {current === "details" ? <DetailsTab vendorId={id} /> : null}
          {current === "offboarding" ? <OffboardingTab vendorId={id} /> : null}
        </Suspense>
      )}
    </div>
  );
}
