import type { Metadata } from "next";
import Link from "next/link";

import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { daysBetween, today } from "@/lib/domain/dates";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

import { ImportDialog } from "./_components/import-dialog";

const t = vendorsText.vendors;
export const metadata: Metadata = { title: t.title };

export default async function VendorsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const vendors = await must(
    ctx.db
      .from("vendor_overview")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("name")
      .limit(1000),
  );
  const requester = ctx.role === "requester";
  const now = today(ctx.workspace.timezone);
  const columns: Column[] = [
    { key: "name", label: "Vendor" },
    { key: "category", label: "Category", filter: true },
    { key: "status", label: "Status", type: "status", filter: true },
    { key: "tier", label: "Tier", type: "status", filter: true },
    // Requesters follow status; risk and commercial figures are not theirs to see.
    ...(requester
      ? []
      : ([
          { key: "level", label: "Risk", type: "risk", filter: true },
          { key: "annual_value", label: "Annual value", type: "money" },
        ] satisfies Column[])),
    { key: "owner_name", label: "Owner", filter: true },
    { key: "stage_days", label: "Days in stage", type: "number" },
    { key: "next_review_date", label: "Next review", type: "date" },
  ];
  const rows = vendors.map((v) => ({
    id: v.id!,
    href: `/app/vendors/${v.id}`,
    name: v.name,
    category: v.category,
    status: v.status,
    tier: v.tier,
    level: v.level,
    score: v.score ?? undefined,
    annual_value: requester ? null : v.annual_value,
    currency: v.currency ?? undefined,
    owner_name: v.owner_name,
    stage_days: daysBetween(v.stage_entered_at!.slice(0, 10), now),
    next_review_date: v.next_review_date,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description}>
        {can(ctx.role, "vendor.edit") ? <ImportDialog /> : null}
        <Button asChild size="sm">
          <Link href="/app/intake/new">{vendorsText.intake.new}</Link>
        </Button>
      </PageHeader>
      <DataTable
        resource="vendors"
        columns={columns}
        rows={rows}
        emptyTitle={t.empty}
        emptyHint={t.emptyHint}
      />
    </div>
  );
}
