import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.intake;
export const metadata: Metadata = { title: t.request };

export default async function IntakeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const { id } = await params;
  const rows = await must(
    ctx.db
      .from("intake_requests")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .eq("id", id)
      .limit(1),
  );
  const intake = rows[0];
  if (!intake) notFound();
  const requester = await must(
    ctx.db.from("staff").select("name").eq("id", intake.requested_by).limit(1),
  );
  const matches = intake.duplicate_matches as { id: string; name: string; reasons: string[] }[];
  const open = !intake.vendor_id && ["duplicate_review", "submitted"].includes(intake.status);
  const decide = open && can(ctx.role, "vendor.edit");
  const url = `/api/intake/${intake.id}/resolve`;
  const reason = [{ name: "reason", label: t.reason, type: "textarea" as const, required: true }];

  return (
    <div className="space-y-6">
      <PageHeader
        title={intake.vendor_name}
        eyebrow={t.request}
        description={<StatusBadge status={intake.status} />}
      >
        {intake.vendor_id ? (
          <Button asChild size="sm">
            <Link href={`/app/vendors/${intake.vendor_id}`}>{t.openVendor}</Link>
          </Button>
        ) : null}
      </PageHeader>

      {intake.status === "linked" ? <p className="text-sm">{t.linked}</p> : null}
      {open && !decide ? <p className="text-sm">{t.waiting}</p> : null}

      {matches.length ? (
        <Section
          title={t.duplicates}
          description={open ? t.duplicatesHint : intake.decision_reason}
        >
          <ul className="divide-y">
            {matches.map((match) => (
              <li
                key={match.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span>
                  <Link
                    href={`/app/vendors/${match.id}`}
                    className="font-medium underline underline-offset-4"
                  >
                    {match.name}
                  </Link>
                  <span className="text-muted-foreground"> · {match.reasons.join(", ")}</span>
                </span>
                {decide ? (
                  <ActionDialog
                    trigger={t.link}
                    title={`${t.link}: ${match.name}`}
                    url={url}
                    variant="outline"
                    values={{ choice: "link", vendor_id: match.id }}
                    fields={reason}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {decide ? (
        <ActionDialog
          trigger={intake.status === "submitted" ? t.resume : t.continueNew}
          title={t.continueNew}
          url={url}
          values={{ choice: "continue" }}
          fields={reason}
        />
      ) : null}

      <Section title={t.request}>
        <Facts
          items={[
            ["Requested by", requester[0]?.name],
            ["Raised", formatDate(intake.created_at, ctx.workspace.timezone)],
            ["Category", intake.category],
            [
              "Estimated annual value",
              intake.annual_value === null
                ? null
                : formatMoney(intake.annual_value, intake.currency),
            ],
            ["Website", intake.website],
            ["Needed by", intake.needed_by ? formatDate(intake.needed_by) : null],
            ["Data", intake.data_types.map(label).join(", ")],
            ["System access", intake.system_access.map(label).join(", ")],
            ["Inherent tier", intake.tier ? label(intake.tier) : null],
            ["Service", intake.service_description],
            ["Justification", intake.business_justification],
            ["Decision note", intake.decision_reason],
          ]}
        />
      </Section>
    </div>
  );
}
