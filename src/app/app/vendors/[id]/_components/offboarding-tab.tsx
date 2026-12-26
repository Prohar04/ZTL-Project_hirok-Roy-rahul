import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { canTransition } from "@/lib/domain/vendor-status";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";
import { offboardingEvidence, offboardingState } from "@/lib/vendors/offboarding";

const t = vendorsText.vendors;

export async function OffboardingTab({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const vendor = await must(
    ctx.db
      .from("vendors")
      .select("id, status, stage_entered_at")
      .eq("workspace_id", ctx.workspace.id)
      .eq("id", vendorId)
      .single(),
  );
  const { evidence, missing } = await offboardingState(ctx, vendor);
  const links = await must(
    ctx.db
      .from("portal_links")
      .select("id, revoked_at, expires_at")
      .eq("workspace_id", ctx.workspace.id)
      .eq("vendor_id", vendorId),
  );
  const live = links.filter((l) => !l.revoked_at && new Date(l.expires_at) > new Date()).length;
  const allowed = can(ctx.role, "vendor.offboard");
  const url = `/api/vendors/${vendorId}/offboarding`;

  return (
    <Section
      title={t.offboarding}
      description={t.offboardingHint}
      action={
        allowed ? (
          <>
            {canTransition(vendor.status, "offboarding") ? (
              <ActionDialog
                trigger={t.startOffboarding}
                title={t.startOffboarding}
                url={url}
                values={{ action: "start" }}
                variant="destructive"
                fields={[{ name: "reason", label: "Reason", type: "textarea", required: true }]}
              />
            ) : null}
            {vendor.status === "offboarding" ? (
              <>
                <ActionDialog
                  trigger={t.recordEvidence}
                  title={t.recordEvidence}
                  url={url}
                  values={{ action: "evidence" }}
                  variant="outline"
                  fields={[
                    {
                      name: "type",
                      label: "Evidence of",
                      type: "select",
                      required: true,
                      options: [...offboardingEvidence],
                    },
                    { name: "summary", label: t.what, type: "textarea", required: true },
                    { name: "confirmed_by", label: t.confirmedBy, required: true },
                  ]}
                />
                {missing.length ? null : (
                  <ActionButton
                    url={url}
                    body={{ action: "complete" }}
                    variant="destructive"
                    confirm={t.completeConfirm}
                  >
                    {t.complete}
                  </ActionButton>
                )}
              </>
            ) : null}
            {vendor.status === "offboarded" ? (
              <ActionButton url={url} body={{ action: "audit_pack" }}>
                {t.auditPack}
              </ActionButton>
            ) : null}
          </>
        ) : null
      }
    >
      <div className="space-y-3 text-sm">
        {["offboarding", "offboarded"].includes(vendor.status) ? (
          <>
            <ul className="divide-y">
              {offboardingEvidence.map((type) => (
                <li key={type} className="flex items-center justify-between py-2">
                  <span>{label(type)}</span>
                  <StatusBadge status={missing.includes(type) ? "missing" : "valid"} />
                </li>
              ))}
            </ul>
            <ul className="space-y-1 text-muted-foreground">
              {evidence.map((item) => (
                <li key={item.id}>
                  <Link href={`/app/evidence/${item.id}`} className="underline underline-offset-4">
                    {item.title}
                  </Link>
                  {item.issuer ? ` · confirmed by ${item.issuer}` : ""} ·{" "}
                  {formatDate(item.created_at, ctx.workspace.timezone)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-muted-foreground">{t.notStarted}</p>
        )}
        <p>Active portal links: {live}</p>
        {vendor.status === "offboarded" ? (
          <Button asChild variant="link" className="h-auto p-0">
            <Link href="/app/reports">{t.openReports}</Link>
          </Button>
        ) : null}
      </div>
    </Section>
  );
}
