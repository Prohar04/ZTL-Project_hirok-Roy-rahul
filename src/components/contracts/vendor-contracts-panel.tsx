import Link from "next/link";

import { StatusBadge } from "@/components/shared/badges";
import { EmptyState, Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { getContext } from "@/lib/tenancy/context";

import { UploadContract } from "./upload-contract";

/** Shown on the vendor page. */
export async function VendorContractsPanel({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx || ctx.role === "requester") return null;
  const ws = ctx.workspace.id;
  const [contracts, renewals] = await Promise.all([
    must(ctx.db.from("contracts").select("id, title, status, value, currency, end_date").eq("workspace_id", ws).eq("vendor_id", vendorId).order("end_date")),
    must(ctx.db.from("renewals").select("id, contract_id, notice_deadline, stage").eq("workspace_id", ws).eq("vendor_id", vendorId)),
  ]);
  return (
    <Section title="Contracts" action={can(ctx.role, "contract.manage") ? <UploadContract trigger="Upload contract" vendorId={vendorId} /> : null}>
      {contracts.length ? (
        <ul className="divide-y text-sm">
          {contracts.map((contract) => {
            const renewal = renewals.find((r) => r.contract_id === contract.id);
            return (
              <li key={contract.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <Link href={`/app/contracts/${contract.id}`} className="font-medium underline-offset-4 hover:underline">{contract.title}</Link>
                <StatusBadge status={contract.status} />
                <span className="text-muted-foreground tabular-nums">{formatMoney(contract.value === null ? null : Number(contract.value), contract.currency)}</span>
                <span className="text-muted-foreground">Ends {formatDate(contract.end_date)}</span>
                {renewal ? <Link href={`/app/renewals/${renewal.id}`} className="ml-auto underline underline-offset-4">Notice by {formatDate(renewal.notice_deadline)}</Link> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No contracts yet" description="Upload an agreement to extract its terms and track its renewal." />
      )}
    </Section>
  );
}
