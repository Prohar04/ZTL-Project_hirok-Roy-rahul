import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Poll } from "@/components/contracts/poll";
import { Restricted } from "@/components/contracts/restricted";
import { UploadContract } from "@/components/contracts/upload-contract";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { effectiveFields, precedence } from "@/lib/contracts/effective";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { contractsText } from "@/lib/i18n/contracts";
import { label } from "@/lib/i18n/en";
import { contractFieldKeys, contractFieldLabels } from "@/lib/seed/contract-keys";
import { getContext } from "@/lib/tenancy/context";

import { ClauseList } from "./_components/clause-list";
import { DocumentPane } from "./_components/document-pane";
import { FieldList } from "./_components/field-list";
import { fieldValue } from "./_components/field-value";
import { ObligationList } from "./_components/obligation-list";

export const metadata: Metadata = { title: "Contract" };
export const maxDuration = 120;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string; field?: string; clause?: string }> };

export default async function ContractPage({ params, searchParams }: Props) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title="Contract" />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const ws = ctx.workspace.id;
  const contract = (await must(ctx.db.from("contracts").select("*, vendor:vendors!inner(id, name)").eq("id", id).eq("workspace_id", ws).limit(1)))[0];
  if (!contract) notFound();

  const [versionRows, fields, clauses, obligations, renewals, staff] = await Promise.all([
    must(ctx.db.from("contract_versions").select("*").eq("contract_id", id).eq("workspace_id", ws)),
    must(ctx.db.from("contract_fields").select("*").eq("contract_id", id).eq("workspace_id", ws)),
    must(ctx.db.from("contract_clauses").select("*").eq("contract_id", id).eq("workspace_id", ws)),
    must(ctx.db.from("obligations").select("*").eq("contract_id", id).eq("workspace_id", ws).order("due_date")),
    must(ctx.db.from("renewals").select("*").eq("contract_id", id).eq("workspace_id", ws)),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws).eq("active", true).order("name")),
  ]);
  const versions = precedence(versionRows).map((v) => ({ ...v, pages: (v.pages ?? []) as string[] }));
  const version = versions.find((v) => v.id === query.v) ?? versions.at(-1);
  const jobs = versions.length
    ? await must(ctx.db.from("outbox_jobs").select("dedupe_key, status, attempts").eq("workspace_id", ws).in("dedupe_key", versions.map((v) => `parse:${v.id}`)))
    : [];
  // The page text is stored before extraction ends, so a live job also counts as busy.
  const busy = (v: (typeof versions)[number]) =>
    v.processing_status === "queued" || v.processing_status === "processing" || jobs.some((j) => j.dedupe_key === `parse:${v.id}` && (j.status === "queued" || j.status === "running"));

  const manage = can(ctx.role, "contract.manage");
  const url = `/api/contracts/${id}`;
  const versionFields = fields.filter((f) => f.version_id === version?.id);
  const cited = fields.find((f) => f.id === query.field) ?? clauses.find((c) => c.id === query.clause);
  const effective = effectiveFields(versions, fields);
  const renewal = renewals[0];
  const file = version?.storage_path ? (await ctx.db.storage.from("documents").createSignedUrl(version.storage_path, 600)).data?.signedUrl : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link href="/app/contracts">Contracts</Link>}
        title={contract.title}
        description={<><Link href={`/app/vendors/${contract.vendor.id}`} className="underline underline-offset-4">{contract.vendor.name}</Link> · {label(contract.type)}</>}
      >
        <StatusBadge status={contract.status} />
        {manage ? (
          <>
            <ActionDialog trigger="Change status" title="Change status" url={url} method="PATCH" variant="outline" values={{ action: "status" }}
              fields={[{ name: "status", label: "Status", type: "select", options: ["draft", "active", "expired", "terminated"], required: true, defaultValue: contract.status }]} />
            <UploadContract trigger="Add amendment" contractId={id} />
          </>
        ) : null}
      </PageHeader>

      <Alert>
        <AlertTitle>Not legal advice</AlertTitle>
        <AlertDescription>{contractsText.notLegalAdvice}</AlertDescription>
      </Alert>

      <Facts
        columns={3}
        items={[
          ["Value", formatMoney(contract.value === null ? null : Number(contract.value), contract.currency)],
          [`Value in ${ctx.workspace.base_currency}`, contract.base_value === null ? (contract.value === null ? null : "No exchange rate stored") : formatMoney(Number(contract.base_value), ctx.workspace.base_currency)],
          ["Effective", formatDate(contract.effective_date)],
          ["Ends", formatDate(contract.end_date)],
          ["Notice period", contract.notice_period_days === null ? null : `${contract.notice_period_days} days`],
          ["Renewal", renewal ? <Link key="r" href={`/app/renewals/${renewal.id}`} className="underline underline-offset-4">Notice by {formatDate(renewal.notice_deadline)}{renewal.dates_verified ? "" : " (unverified)"}</Link> : null],
        ]}
      />

      {versions.length > 1 ? (
        <nav aria-label="Document versions" className="flex flex-wrap gap-2">
          {versions.map((v) => (
            <Button key={v.id} asChild size="sm" variant={v.id === version?.id ? "default" : "outline"}>
              <Link href={`?v=${v.id}`} aria-current={v.id === version?.id ? "page" : undefined}>
                {v.kind === "amendment" ? "Amendment" : "Original"} (v{v.version}{v.effective_date ? `, ${formatDate(v.effective_date)}` : ""})
              </Link>
            </Button>
          ))}
        </nav>
      ) : null}

      {versions.filter(busy).map((v) => <Poll key={v.id} label={`Reading version ${v.version}. This page updates by itself.`} />)}

      {version && !busy(version) && (version.processing_status === "failed" || version.processing_status === "needs_ocr") ? (
        <Alert variant="destructive">
          <AlertTitle>{version.processing_status === "needs_ocr" ? "This file is a scan without readable text" : "This file could not be read"}</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{version.processing_status === "needs_ocr" ? "Upload a version with selectable text, or enter the terms by hand." : (version.processing_error ?? "Try again, or enter the terms by hand.")}</p>
            {manage ? (
              <span className="flex flex-wrap gap-2">
                <ActionButton url={url} method="PATCH" body={{ action: "retry", versionId: version.id }} success="Reading again">Try again</ActionButton>
                <ActionButton url={url} method="PATCH" body={{ action: "manual", versionId: version.id }}>Enter by hand</ActionButton>
              </span>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {version ? (
        <Section
          title="Document and extracted terms"
          description={version.file_name ?? "Stored page text"}
          action={file ? <Button asChild variant="outline" size="sm"><a href={file}>Open original file</a></Button> : null}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DocumentPane pages={version.pages} page={cited?.page} quote={cited?.quote} />
            {versionFields.length ? (
              <FieldList contractId={id} versionId={version.id} currency={contract.currency} fields={versionFields} manage={manage} staffNames={new Map(staff.map((s) => [s.id, s.name]))} />
            ) : (
              <EmptyState title={busy(version) ? "Extracting terms" : "No terms recorded for this version"}>
                {manage && !busy(version) ? <ActionButton url={url} method="PATCH" body={{ action: "manual", versionId: version.id }}>Enter by hand</ActionButton> : null}
              </EmptyState>
            )}
          </div>
        </Section>
      ) : (
        <EmptyState title="No document attached" description="Add the agreement to extract its terms." />
      )}

      {versions.length > 1 ? (
        <Section title="Terms in force" description="A later amendment overrides the values it states; everything else carries over.">
          <Facts
            items={contractFieldKeys.flatMap((key) => {
              const entry = effective.get(key);
              if (!entry) return [];
              const before = entry.replaced.at(-1);
              return [[contractFieldLabels[key], (
                <>
                  {fieldValue(key, entry.field.value, contract.currency)}
                  <span className="text-muted-foreground block text-xs">
                    From {entry.version.kind === "amendment" ? "amendment" : "original"} v{entry.version.version}, {entry.field.status}
                    {before && before.value !== entry.field.value ? `; replaces ${fieldValue(key, before.value, contract.currency)}` : ""}
                  </span>
                </>
              )] as [string, React.ReactNode]];
            })}
          />
        </Section>
      ) : null}

      <Section
        title="Playbook comparison"
        description="Deviations and missing clauses, with fallback wording to propose."
        action={manage ? <ActionButton url={url} method="PATCH" body={{ action: "reanalyze" }} success="Compared again">Compare again</ActionButton> : null}
      >
        <ClauseList contractId={id} clauses={clauses} versions={[...versions].reverse()} manage={manage} />
      </Section>

      <Section title="Obligations" description="Each one is an owned task.">
        <ObligationList contractId={id} obligations={obligations} staff={staff} manage={manage} />
      </Section>
    </div>
  );
}
