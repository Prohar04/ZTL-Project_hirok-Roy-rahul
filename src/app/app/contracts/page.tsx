import type { Metadata } from "next";
import Link from "next/link";

import { Restricted } from "@/components/contracts/restricted";
import { UploadContract } from "@/components/contracts/upload-contract";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { contractsText } from "@/lib/i18n/contracts";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: contractsText.contracts.title };

export default async function ContractsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title={contractsText.contracts.title} />;
  const ws = ctx.workspace.id;
  const [contracts, vendors, clauses] = await Promise.all([
    must(ctx.db.from("contracts").select("*, vendor:vendors!inner(name)").eq("workspace_id", ws).order("end_date")),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("contract_clauses").select("contract_id").eq("workspace_id", ws).eq("status", "open").in("assessment", ["unacceptable", "missing"])),
  ]);
  const rows = contracts.map((c) => ({
    id: c.id,
    href: `/app/contracts/${c.id}`,
    title: c.title,
    vendor: c.vendor.name,
    type: c.type,
    status: c.status,
    value: c.value,
    currency: c.currency,
    end_date: c.end_date,
    gaps: clauses.filter((x) => x.contract_id === c.id).length,
  }));
  return (
    <div className="space-y-6">
      <PageHeader title={contractsText.contracts.title} description={contractsText.contracts.description}>
        <Button asChild variant="outline" size="sm"><Link href="/app/contracts/playbook">{contractsText.playbook.title}</Link></Button>
        {can(ctx.role, "contract.manage") ? <UploadContract trigger="Upload contract" vendors={vendors} /> : null}
      </PageHeader>
      <DataTable
        resource="contracts"
        rows={rows}
        emptyTitle="No contracts yet"
        emptyHint="Upload a PDF, Word or text agreement to start."
        columns={[
          { key: "title", label: "Contract" },
          { key: "vendor", label: "Vendor", filter: true },
          { key: "type", label: "Type", type: "code", filter: true },
          { key: "status", label: "Status", type: "status", filter: true },
          { key: "value", label: "Value", type: "money" },
          { key: "end_date", label: "Ends", type: "date" },
          { key: "gaps", label: "Open clause gaps", type: "number" },
        ]}
      />
      <p className="text-muted-foreground text-xs">{contractsText.notLegalAdvice}</p>
    </div>
  );
}
