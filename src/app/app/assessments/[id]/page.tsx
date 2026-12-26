import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FindingsList, personOptions } from "@/components/risk/findings-list";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { levelOf } from "@/lib/domain/scoring";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import { domains, severities } from "@/lib/risk/pure";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Assessment" };

const scored = (value: number | null) => (value === null ? "Not recorded" : <RiskBadge level={levelOf(value)} score={value} />);

export default async function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={risk.restricted} />;
  const { id } = await params;
  const found = /^[0-9a-f-]{36}$/i.test(id)
    ? await must(ctx.db.from("assessments").select("*, vendors(name)").eq("id", id).eq("workspace_id", ctx.workspace.id))
    : [];
  const assessment = found[0];
  if (!assessment) notFound();

  const [findings, evidence, people] = await Promise.all([
    must(ctx.db.from("findings").select("*, remediation_actions(*), risk_exceptions(*)").eq("assessment_id", id).order("created_at", { ascending: false })),
    must(ctx.db.from("evidence_documents").select("id, title, type, status, expires_at, processing_status").eq("vendor_id", assessment.vendor_id).order("created_at", { ascending: false })),
    must(ctx.db.from("staff").select("id, name, role").eq("workspace_id", ctx.workspace.id).eq("active", true).order("name")),
  ]);

  const open = assessment.status !== "completed";
  const manage = can(ctx.role, "assessment.manage");
  const url = `/api/assessments/${id}`;
  const person = (staffId: string | null) => people.find((p) => p.id === staffId)?.name ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={assessment.title}
        eyebrow={<><Link href="/app/assessments">Risk assessments</Link> / <Link href={`/app/vendors/${assessment.vendor_id}`}>{assessment.vendors?.name}</Link></>}
        description={assessment.scope}
      >
        <StatusBadge status={assessment.status} />
        {manage && open ? (
          <ActionDialog
            trigger="Edit" variant="outline" title="Assessment details" url={url} method="PATCH" values={{ action: "update" }}
            fields={[
              { name: "scope", label: "Scope", type: "textarea", defaultValue: assessment.scope },
              { name: "domains", label: "Domains", type: "multiselect", options: [...domains], defaultValue: assessment.domains },
              { name: "control_effectiveness", label: "Control effectiveness (0-100)", type: "number", defaultValue: assessment.control_effectiveness, help: "Residual risk = inherent risk × (100 − effectiveness) ÷ 100." },
              { name: "owner_id", label: "Owner", type: "select", options: personOptions(people), defaultValue: assessment.owner_id },
              { name: "due_date", label: "Due date", type: "date", defaultValue: assessment.due_date },
            ]}
          />
        ) : null}
        {manage && assessment.status === "in_progress" ? <ActionButton url={url} method="PATCH" body={{ action: "submit" }} success="Submitted for review">Submit for review</ActionButton> : null}
        {manage && assessment.status === "pending_review" ? (
          <ActionDialog
            trigger="Decide" variant="default" title="Record the decision" url={url} method="PATCH" values={{ action: "decide" }} submitLabel="Record decision"
            fields={[
              { name: "decision", label: "Decision", type: "select", required: true, options: ["accept", "accept_with_conditions", "reject"] },
              { name: "rationale", label: "Rationale", type: "textarea", required: true },
              { name: "nextReviewDate", label: "Next review date", type: "date", required: true },
            ]}
          />
        ) : null}
      </PageHeader>

      <Section title="Summary">
        <Facts
          columns={3}
          items={[
            ["Inherent risk", scored(assessment.inherent_score)],
            ["Control effectiveness", assessment.control_effectiveness === null ? "Not recorded" : `${assessment.control_effectiveness} of 100`],
            ["Residual risk", scored(assessment.residual_score)],
            ["Trigger", label(assessment.trigger)],
            ["Owner", person(assessment.owner_id)],
            ["Due", formatDate(assessment.due_date)],
            ["Domains", assessment.domains.map((d) => label(d)).join(", ")],
            ["Decision", assessment.decision ? `${label(assessment.decision)} by ${person(assessment.decided_by) ?? "—"}, ${formatDate(assessment.decided_at, ctx.workspace.timezone)}` : null],
            ["Rationale", assessment.decision_rationale],
            ["Next review", formatDate(assessment.next_review_date)],
          ]}
        />
      </Section>

      <Section title="Evidence">
        {evidence.length ? (
          <ul className="space-y-2 text-sm">
            {evidence.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center gap-2">
                <Link className="underline-offset-4 hover:underline" href={`/app/evidence/${document.id}`}>{document.title}</Link>
                <StatusBadge status={document.status} />
                <span className="text-muted-foreground text-xs">{label(document.type)} · expires {formatDate(document.expires_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No evidence on file" description="Request it through a questionnaire or upload it under Evidence." />
        )}
      </Section>

      <Section
        title={risk.panel.findings}
        action={open ? (
          <>
            {manage ? <ActionButton url={url} method="PATCH" body={{ action: "draft_findings" }}>Draft from evidence</ActionButton> : null}
            {can(ctx.role, "finding.manage") ? (
              <ActionDialog
                trigger="Add finding" title="Add a finding" url="/api/findings" values={{ vendor_id: assessment.vendor_id, assessment_id: id }}
                fields={[
                  { name: "title", label: "Title", required: true },
                  { name: "description", label: "Description", type: "textarea" },
                  { name: "domain", label: "Domain", type: "select", required: true, options: [...domains] },
                  { name: "severity", label: "Severity", type: "select", required: true, options: [...severities] },
                  { name: "owner_id", label: "Owner", type: "select", options: personOptions(people) },
                  { name: "due_date", label: "Due date", type: "date" },
                ]}
              />
            ) : null}
          </>
        ) : null}
      >
        <FindingsList findings={findings} people={people} role={ctx.role} staffId={ctx.staff.id} />
      </Section>
    </div>
  );
}
