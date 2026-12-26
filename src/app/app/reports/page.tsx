import type { Metadata } from "next";

import { Restricted } from "@/components/contracts/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { draftKindLabels, type DraftKind } from "@/lib/drafting/kinds";
import { contractsText } from "@/lib/i18n/contracts";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: contractsText.reports.title };
export const maxDuration = 60;

export default async function ReportsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title={contractsText.reports.title} />;
  const ws = ctx.workspace.id;
  const [drafts, vendors, staff] = await Promise.all([
    must(ctx.db.from("drafts").select("id, title, kind, status, ai_generated, created_by, created_at").eq("workspace_id", ws).order("created_at", { ascending: false })),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws)),
  ]);
  const options = vendors.map((v) => ({ value: v.id, label: v.name }));
  const vendorFields: Field[] = [
    { name: "vendorId", label: "Vendor", type: "select", options, required: true },
    { name: "instructions", label: "Anything to address", type: "textarea" },
  ];
  const forVendor = (kind: DraftKind) => (
    <ActionDialog trigger={draftKindLabels[kind]} title={draftKindLabels[kind]} url="/api/drafts" values={{ kind }} fields={vendorFields} variant="outline" submitLabel="Create draft" />
  );

  return (
    <div className="space-y-6">
      <PageHeader title={contractsText.reports.title} description={contractsText.reports.description}>
        {can(ctx.role, "draft.create") ? (
          <>
            <ActionButton url="/api/drafts" body={{ kind: "board_report" }} variant="default">Board risk report</ActionButton>
            <ActionDialog trigger="Vendor comparison" title="Vendor comparison" description="Choose two to five vendors." url="/api/drafts" values={{ kind: "vendor_comparison" }} variant="outline" submitLabel="Create draft"
              fields={[{ name: "vendorIds", label: "Vendors", type: "multiselect", options }]} />
            {forVendor("audit_pack")}
            {forVendor("remediation_request")}
            {forVendor("renegotiation_brief")}
            {forVendor("termination_notice")}
          </>
        ) : null}
      </PageHeader>
      <DataTable
        resource="drafts"
        emptyTitle="No drafts yet"
        emptyHint="Create a board report or a vendor comparison to start."
        rows={drafts.map((d) => ({
          id: d.id, href: `/app/reports/${d.id}`, title: d.title, kind: draftKindLabels[d.kind as DraftKind], status: d.status,
          author: staff.find((s) => s.id === d.created_by)?.name, ai: d.ai_generated, created: d.created_at.slice(0, 10),
        }))}
        columns={[
          { key: "title", label: "Document" },
          { key: "kind", label: "Kind", filter: true },
          { key: "status", label: "Status", type: "status", filter: true },
          { key: "author", label: "Created by", filter: true },
          { key: "ai", label: "AI drafted", type: "bool" },
          { key: "created", label: "Created", type: "date" },
        ]}
      />
    </div>
  );
}
