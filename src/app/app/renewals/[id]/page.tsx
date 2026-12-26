import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Restricted } from "@/components/contracts/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { AiBadge, StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { can } from "@/lib/auth/permissions";
import { decisions, reviewPack, type StoredPack } from "@/lib/contracts/renewal";
import { must } from "@/lib/db";
import { daysBetween, formatDate, today } from "@/lib/domain/dates";
import { draftKindLabels, type DraftKind } from "@/lib/drafting/kinds";
import { contractsText } from "@/lib/i18n/contracts";
import { label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

import { ReviewPackSections } from "./_components/review-pack";

export const metadata: Metadata = { title: "Renewal" };
export const maxDuration = 60;

export default async function RenewalPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title="Renewal" />;
  const { id } = await params;
  const ws = ctx.workspace.id;
  const found = await must(ctx.db.from("renewals").select("id").eq("id", id).eq("workspace_id", ws).limit(1));
  if (!found.length) notFound();
  const [pack, drafts, staff] = await Promise.all([
    reviewPack(ctx, id),
    must(ctx.db.from("drafts").select("id, title, kind, status").eq("workspace_id", ws).eq("renewal_id", id).order("created_at", { ascending: false })),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws).eq("active", true).order("name")),
  ]);
  const { renewal } = pack;
  const days = daysBetween(today(ctx.workspace.timezone), renewal.notice_deadline);
  const decided = renewal.stage === "decided";
  const stored = renewal.review_pack as StoredPack | null;
  const recommendation = stored?.recommendation;
  const decide = can(ctx.role, "renewal.decide");
  const url = `/api/renewals/${id}`;
  const nameOf = (staffId: string | null) => staff.find((s) => s.id === staffId)?.name ?? null;
  const draftButton = (kind: DraftKind) => (
    <ActionButton key={kind} url="/api/drafts" body={{ kind, renewalId: id }}>Draft {draftKindLabels[kind].toLowerCase()}</ActionButton>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link href="/app/renewals">Renewals</Link>}
        title={renewal.contract.title}
        description={<><Link href={`/app/vendors/${renewal.vendor.id}`} className="underline underline-offset-4">{renewal.vendor.name}</Link> · <Link href={`/app/contracts/${renewal.contract_id}`} className="underline underline-offset-4">View contract</Link></>}
      >
        <StatusBadge status={renewal.stage} />
        {decide ? (
          <ActionDialog trigger="Assign owner" title="Assign owner" url={url} method="PATCH" variant="outline" values={{ action: "assign" }}
            fields={[{ name: "ownerId", label: "Owner", type: "select", required: true, defaultValue: renewal.owner_id, options: staff.map((s) => ({ value: s.id, label: s.name })) }]} />
        ) : null}
      </PageHeader>

      {!decided && days < 0 ? (
        <Alert variant="destructive">
          <AlertTitle>{contractsText.missed}</AlertTitle>
          <AlertDescription>{renewal.auto_renewal ? contractsText.willRenew : "Check the contract for what happens at the end of the term."}</AlertDescription>
        </Alert>
      ) : null}
      {renewal.dates_verified ? null : (
        <Alert>
          <AlertTitle>{contractsText.unverified}</AlertTitle>
          <AlertDescription>{contractsText.unverifiedHelp}</AlertDescription>
        </Alert>
      )}

      <Facts
        columns={3}
        items={[
          ["Notice deadline", formatDate(renewal.notice_deadline)],
          ["Days left to give notice", days < 0 ? "Passed" : days],
          ["Term ends", formatDate(renewal.end_date)],
          ["Renews automatically", renewal.auto_renewal ? "Yes" : "No"],
          ["Owner", nameOf(renewal.owner_id)],
          ["Alert intervals", `${ctx.workspace.alert_days.join(", ")} days before the deadline`],
        ]}
      />

      <Section
        title="Decision"
        description="Renew, renegotiate, replace or exit. It takes effect once someone else approves it."
        action={decide && !decided && !pack.pending ? (
          <ActionDialog trigger="Propose decision" title="Propose decision" url={url} method="PATCH" values={{ action: "decide" }} submitLabel="Send for approval"
            fields={[
              { name: "decision", label: "Decision", type: "select", options: [...decisions], required: true },
              { name: "reason", label: "Reason", type: "textarea", required: true },
            ]} />
        ) : null}
      >
        {renewal.decision ? (
          <Facts items={[
            [decided ? "Approved decision" : "Proposed decision", label(renewal.decision)],
            ["Reason", renewal.decision_reason],
            ...(decided ? [["Approved by", nameOf(renewal.decided_by)], ["Approved on", formatDate(renewal.decided_at?.slice(0, 10))]] as [string, string | null][] : []),
          ]} />
        ) : (
          <p className="text-muted-foreground text-sm">No decision yet.</p>
        )}
        {pack.pending ? <p className="mt-3 text-sm">Waiting for approval. Another person decides it in <Link href="/app/tasks" className="underline underline-offset-4">My Tasks</Link>.</p> : null}
      </Section>

      <Section
        title="Recommendation"
        description="Advice from the recorded facts. It does not decide anything."
        action={decide ? <ActionButton url={url} method="PATCH" body={{ action: "recommend" }} success="Recommendation updated">{recommendation ? "Refresh" : "Get recommendation"}</ActionButton> : null}
      >
        {recommendation ? (
          <div className="space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-2"><StatusBadge status={recommendation.action} /> <AiBadge provider={stored?.generatedBy} /></p>
            <p>{recommendation.rationale}</p>
            <ul className="text-muted-foreground list-disc pl-5">{recommendation.points?.map((point) => <li key={point}>{point}</li>)}</ul>
            {stored?.generatedAt ? <p className="text-muted-foreground text-xs">Generated {formatDate(stored.generatedAt, ctx.workspace.timezone)} from this review pack.</p> : null}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">None generated yet.</p>
        )}
      </Section>

      <Section title="Notices and briefs" description={contractsText.noSend} action={can(ctx.role, "draft.create") ? (
        <>
          {draftButton("renegotiation_brief")}
          {decided && renewal.decision === "renew" ? draftButton("renewal_notice") : null}
          {decided && (renewal.decision === "exit" || renewal.decision === "replace") ? draftButton("termination_notice") : null}
        </>
      ) : null}>
        {drafts.length ? (
          <ul className="divide-y text-sm">
            {drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                <Link href={`/app/reports/${d.id}`} className="font-medium underline-offset-4 hover:underline">{d.title}</Link>
                <span className="text-muted-foreground">{draftKindLabels[d.kind as DraftKind]}</span>
                <StatusBadge status={d.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">No drafts yet. A notice can be drafted once the decision is approved.</p>
        )}
      </Section>

      <ReviewPackSections pack={pack} baseCurrency={ctx.workspace.base_currency} seesSpend={["owner", "procurement", "finance", "approver", "risk_analyst"].includes(ctx.role)} />
    </div>
  );
}
