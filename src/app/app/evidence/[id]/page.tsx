import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/questionnaires/auto-refresh";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { en, label } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { evidenceTypes } from "@/lib/questionnaires/upload";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Evidence document" };
export const maxDuration = 120;

export default async function EvidenceDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={en.states.restricted} />;
  const { id } = await params;
  const ws = ctx.workspace.id;
  const doc = await must(ctx.db.from("evidence_documents").select("*, vendor:vendors(name)").eq("workspace_id", ws).eq("id", id).single());
  const [factors, answers] = await Promise.all([
    must(ctx.db.from("risk_factor_values").select("id, factor_key, value, status, expires_at").eq("workspace_id", ws).eq("evidence_id", id)),
    must(ctx.db.from("answers").select("id, ai_value, ai_status, assignment_id, question:questions(text)").eq("workspace_id", ws).eq("ai_citation->>documentId", id)),
  ]);
  const manage = can(ctx.role, "evidence.manage");
  const api = `/api/evidence/${id}`;
  const pages = doc.pages as string[];
  const busy = ["queued", "processing"].includes(doc.processing_status);

  return (
    <div className="space-y-6">
      <AutoRefresh active={busy} />
      <PageHeader
        title={doc.title}
        eyebrow={<Link href={`/app/vendors/${doc.vendor_id}`} className="underline">{doc.vendor?.name}</Link>}
        description={<span className="flex items-center gap-2"><StatusBadge status={doc.status} /> <StatusBadge status={doc.processing_status} /></span>}
      >
        {doc.storage_path ? <Button variant="outline" size="sm" asChild><a href={`${api}/download`}>Download</a></Button> : null}
        {manage ? (
          <>
            <ActionDialog
              trigger={doc.status === "valid" ? "Update and re-verify" : "Verify"} title="Verify evidence" url={api} values={{ action: "verify" }} success="Verified"
              description="Verify only after reading the document. A verified document lowers the related risk factors until it expires."
              fields={[
                { name: "title", label: "Title", required: true, defaultValue: doc.title },
                { name: "type", label: "Type", type: "select", required: true, defaultValue: doc.type, options: [...evidenceTypes] },
                { name: "issuer", label: "Issuer", defaultValue: doc.issuer },
                { name: "validFrom", label: "Valid from", type: "date", defaultValue: doc.valid_from },
                { name: "expiresAt", label: "Expires", type: "date", defaultValue: doc.expires_at },
              ]}
            />
            {doc.status !== "rejected" ? <ActionButton url={api} body={{ action: "reject" }} confirm="Rejected evidence stops counting towards the score.">Reject</ActionButton> : null}
          </>
        ) : null}
      </PageHeader>

      {doc.processing_status === "failed" || doc.processing_status === "needs_ocr" || busy ? (
        <Alert variant={busy ? "default" : "destructive"}>
          <AlertTitle>{label(doc.processing_status)}</AlertTitle>
          <AlertDescription>
            {doc.processing_status === "needs_ocr" ? q.needsOcr : doc.processing_status === "failed" ? (doc.processing_error ?? "The file could not be read.") : "The document is being read."}
            {manage && doc.storage_path && doc.processing_status !== "processing" ? <ActionButton url={api} body={{ action: "retry" }}>Try again</ActionButton> : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <Section title="Details">
        <Facts columns={3} items={[
          ["Type", label(doc.type)], ["Issuer", doc.issuer], ["Valid from", formatDate(doc.valid_from)], ["Expires", formatDate(doc.expires_at)],
          ["File", doc.file_name ?? q.textOnly], ["Uploaded by", label(doc.uploaded_by)], ["Added", formatDate(doc.created_at)],
          ["Malware scan", doc.scan_status === "not_scanned" ? q.scanNotice : label(doc.scan_status)],
        ]} />
      </Section>

      <Section title="Used by">
        {factors.length || answers.length ? (
          <ul className="space-y-2 text-sm">
            {factors.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-2">
                Risk factor <span className="font-medium">{label(f.factor_key)}</span> = {f.value} <StatusBadge status={f.status} />
                <span className="text-muted-foreground text-xs">until {formatDate(f.expires_at)}</span>
              </li>
            ))}
            {answers.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/app/questionnaires/${a.assignment_id}`} className="underline">{a.question?.text}</Link> → {a.ai_value} <StatusBadge status={a.ai_status} />
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground text-sm">Nothing relies on this document yet.</p>}
      </Section>

      <Section title="Document text" description="Text supplied by a third party. It is quoted, never obeyed.">
        {pages.length ? pages.map((page, index) => (
          <div key={index} className="mb-4 last:mb-0">
            <h3 className="text-muted-foreground mb-1 text-xs">Page {index + 1}</h3>
            <p className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-wrap">{page}</p>
          </div>
        )) : <EmptyState title="No readable text" />}
      </Section>
    </div>
  );
}
