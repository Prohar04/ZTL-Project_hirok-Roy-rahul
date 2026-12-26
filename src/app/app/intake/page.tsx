import type { Metadata } from "next";
import Link from "next/link";

import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { must } from "@/lib/db";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.intake;
export const metadata: Metadata = { title: t.title };

const columns: Column[] = [
  { key: "vendor_name", label: "Supplier" },
  { key: "category", label: "Category", filter: true },
  { key: "status", label: "Status", type: "status", filter: true },
  { key: "tier", label: "Tier", type: "status", filter: true },
  { key: "requester", label: "Requested by", filter: true },
  { key: "annual_value", label: "Annual value", type: "money" },
  { key: "needed_by", label: "Needed by", type: "date" },
  { key: "created", label: "Raised", type: "date" },
];

export default async function IntakePage() {
  const ctx = await getContext();
  if (!ctx) return null;
  // RLS shows requesters only their own requests.
  const [requests, staff] = await Promise.all([
    must(
      ctx.db
        .from("intake_requests")
        .select("*")
        .eq("workspace_id", ctx.workspace.id)
        .order("created_at", { ascending: false })
        .limit(500),
    ),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ctx.workspace.id)),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const rows = requests.map((r) => ({
    id: r.id,
    href: `/app/intake/${r.id}`,
    vendor_name: r.vendor_name,
    category: r.category,
    status: r.status,
    tier: r.tier,
    requester: names.get(r.requested_by),
    annual_value: r.annual_value,
    currency: r.currency,
    needed_by: r.needed_by,
    created: r.created_at.slice(0, 10),
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description}>
        <Button asChild size="sm">
          <Link href="/app/intake/new">{t.new}</Link>
        </Button>
      </PageHeader>
      <DataTable
        resource="intake"
        columns={columns}
        rows={rows}
        emptyTitle={t.empty}
        emptyHint={t.emptyHint}
      />
    </div>
  );
}
