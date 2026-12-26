import type { Metadata } from "next";

import { AutoRefresh } from "@/components/questionnaires/auto-refresh";
import { EvidenceUpload } from "@/components/questionnaires/evidence-upload";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Stat } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { en } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Evidence" };
export const maxDuration = 120;

export default async function EvidencePage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={en.states.restricted} />;
  const ws = ctx.workspace.id;
  const [documents, vendors] = await Promise.all([
    must(ctx.db.from("evidence_documents").select("id, title, type, issuer, expires_at, status, processing_status, vendor:vendors(name)").eq("workspace_id", ws).order("created_at", { ascending: false })),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("name")),
  ]);
  const asOf = today(ctx.workspace.timezone);
  const soon = addDays(asOf, 60);
  const validity = (expires: string | null) => (!expires ? "no_expiry" : expires < asOf ? "expired" : expires <= soon ? "expiring" : "current");

  return (
    <div className="space-y-6">
      <AutoRefresh active={documents.some((d) => ["queued", "processing"].includes(d.processing_status))} />
      <PageHeader title="Evidence" description="Certificates, reports and policies, reused across questionnaires and risk scores once verified.">
        {can(ctx.role, "evidence.manage") ? <EvidenceUpload vendors={vendors} /> : null}
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Documents" value={documents.length} />
        <Stat label="Awaiting verification" value={documents.filter((d) => d.status === "pending_review").length} />
        <Stat label="Expiring within 60 days" value={documents.filter((d) => validity(d.expires_at) === "expiring").length} />
        <Stat label="Expired" value={documents.filter((d) => validity(d.expires_at) === "expired").length} />
      </div>
      <DataTable
        resource="evidence"
        emptyTitle="No evidence yet"
        columns={[
          { key: "title", label: "Title" },
          { key: "vendor", label: "Vendor", filter: true },
          { key: "type", label: "Type", type: "code", filter: true },
          { key: "issuer", label: "Issuer" },
          { key: "expires", label: "Expires", type: "date" },
          { key: "validity", label: "Validity", type: "status", filter: true },
          { key: "status", label: "Review", type: "status", filter: true },
          { key: "processing", label: "Reading", type: "status", filter: true },
        ]}
        rows={documents.map((d) => ({
          id: d.id, href: `/app/evidence/${d.id}`, title: d.title, vendor: d.vendor?.name, type: d.type, issuer: d.issuer,
          expires: d.expires_at, validity: validity(d.expires_at), status: d.status, processing: d.processing_status,
        }))}
      />
    </div>
  );
}
