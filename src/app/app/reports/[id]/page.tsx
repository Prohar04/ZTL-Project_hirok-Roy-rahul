import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Restricted } from "@/components/contracts/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { AiBadge, SimulatedBadge, StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { draftKindLabels, type DraftKind } from "@/lib/drafting/kinds";
import { contractsText } from "@/lib/i18n/contracts";
import { getContext } from "@/lib/tenancy/context";

import { DraftEditor } from "./_components/editor";

export const metadata: Metadata = { title: "Draft" };

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title="Draft" />;
  const { id } = await params;
  const ws = ctx.workspace.id;
  const draft = (await must(ctx.db.from("drafts").select("*").eq("id", id).eq("workspace_id", ws).limit(1)))[0];
  if (!draft) notFound();
  const staff = await must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws));
  const nameOf = (staffId: string | null) => staff.find((s) => s.id === staffId)?.name ?? "a colleague";
  // Seeded drafts store no number, so position stands in for it.
  const citations = (draft.citations as { n?: number; label: string; href?: string }[]).map((c, i) => ({ ...c, n: c.n ?? i + 1 }));
  const act = can(ctx.role, "draft.create");
  const url = `/api/drafts/${id}`;
  const approved = draft.status === "approved" || draft.status === "sent_simulated";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link href="/app/reports">Reports</Link>}
        title={draft.title}
        description={`${draftKindLabels[draft.kind as DraftKind]} by ${nameOf(draft.created_by)}, ${formatDate(draft.created_at.slice(0, 10))}`}
      >
        <StatusBadge status={draft.status} />
        {draft.ai_generated ? <AiBadge provider="model">AI draft</AiBadge> : <SimulatedBadge>Assembled from records</SimulatedBadge>}
        {act && draft.status === "draft" ? <ActionButton url={url} method="PATCH" body={{ action: "submit" }} variant="default" success="Sent for approval">Submit for approval</ActionButton> : null}
        {act && draft.status === "approved" ? <ActionButton url={url} method="PATCH" body={{ action: "send" }} variant="default" confirm={contractsText.noSend}>Send (simulation)</ActionButton> : null}
        {act && approved ? (
          <>
            <Button asChild variant="outline" size="sm"><a href={`/api/drafts/${id}/export`} target="_blank" rel="noreferrer">Printable version</a></Button>
            <Button asChild variant="outline" size="sm"><a href={`/api/drafts/${id}/export?download=1`}>Download</a></Button>
          </>
        ) : null}
      </PageHeader>

      {draft.status === "pending_approval" ? <p className="text-sm">Waiting for approval. Another person decides it in <Link href="/app/tasks" className="underline underline-offset-4">My Tasks</Link>.</p> : null}
      {draft.status === "approved" ? <p className="text-sm">Approved by {nameOf(draft.approved_by)}. {contractsText.noSend}</p> : null}
      {draft.status === "sent_simulated" ? <p className="text-sm">Recorded as sent in simulation on {formatDate(draft.sent_at, ctx.workspace.timezone)}. Nothing was delivered.</p> : null}
      {draft.status === "rejected" ? <p className="text-destructive text-sm">Rejected. Edit it to return it to draft.</p> : null}

      {act && (draft.status === "draft" || draft.status === "rejected") ? (
        <DraftEditor key={draft.updated_at} id={id} title={draft.title} body={draft.body} />
      ) : (
        <article className="rounded-lg border p-5 font-serif text-sm break-words whitespace-pre-wrap">{draft.body}</article>
      )}

      <Section title="Sources" description="The [n] markers in the text point to these records.">
        {citations.length ? (
          <ol className="space-y-1 text-sm">
            {citations.map((c) => (
              <li key={c.n}>
                <span className="text-muted-foreground tabular-nums">[{c.n}]</span>{" "}
                {c.href?.startsWith("/app/") ? <Link href={c.href} className="underline underline-offset-4">{c.label}</Link> : c.label}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground text-sm">No records matched.</p>
        )}
      </Section>
    </div>
  );
}
