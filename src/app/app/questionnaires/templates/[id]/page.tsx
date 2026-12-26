import type { Metadata } from "next";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { en, label } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { getContext } from "@/lib/tenancy/context";

import { questionFields } from "../../_components/question-fields";

export const metadata: Metadata = { title: "Questionnaire template" };

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={en.states.restricted} />;
  const { id } = await params;
  const ws = ctx.workspace.id;
  const template = await must(ctx.db.from("questionnaire_templates").select("id, name, domain, description").eq("workspace_id", ws).eq("id", id).single());
  const versions = await must(ctx.db.from("questionnaire_versions")
    .select("id, version, status, questions(*, mappings:control_mappings(framework, control_ref))")
    .eq("workspace_id", ws).eq("template_id", id).order("version", { ascending: false }));
  const manage = can(ctx.role, "questionnaire.manage");
  const hasDraft = versions.some((v) => v.status === "draft");

  return (
    <div className="space-y-6">
      <PageHeader title={template.name} description={template.description} eyebrow={`${label(template.domain)} template`}>
        {manage && !hasDraft ? <ActionButton url="/api/questionnaires/versions" body={{ templateId: id }}>New version</ActionButton> : null}
      </PageHeader>
      {versions.map((version) => {
        const questions = [...version.questions].sort((a, b) => a.position - b.position);
        const draft = version.status === "draft";
        const sections = [...new Set(questions.map((x) => x.section))];
        return (
          <Section
            key={version.id}
            title={`Version ${version.version}`}
            description={<span className="flex items-center gap-2"><StatusBadge status={version.status} />{draft ? "Editable until published." : "Published versions cannot change."}</span>}
            action={draft && manage ? (
              <>
                <ActionDialog trigger="Add question" title="Add question" url={`/api/questionnaires/versions/${version.id}`} fields={questionFields()} variant="outline" />
                <ActionButton url={`/api/questionnaires/versions/${version.id}`} method="PATCH" variant="default" confirm="Once published, this version can never be edited.">Publish</ActionButton>
              </>
            ) : null}
          >
            {!questions.length ? <EmptyState title={q.noQuestions} /> : sections.map((section) => (
              <div key={section} className="mb-4 last:mb-0">
                <h3 className="mb-2 text-sm font-semibold">{section}</h3>
                <ol className="divide-y rounded-lg border text-sm">
                  {questions.filter((x) => x.section === section).map((question) => {
                    const condition = question.condition as { key: string; equals: string } | null;
                    return (
                      <li key={question.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p>{question.text}</p>
                          <p className="text-muted-foreground text-xs">
                            Key: {question.key} · {label(question.type)} · weight {question.weight} · {question.required ? "required" : "optional"}
                            {question.options.length ? ` · ${question.options.join(" / ")}` : ""}
                            {condition ? ` · shown if ${condition.key} = ${condition.equals}` : ""}
                            {question.evidence_type ? ` · needs ${label(question.evidence_type)}` : ""}
                          </p>
                          <p className="mt-1 flex flex-wrap gap-1">
                            {question.mappings.map((m) => <Badge key={`${m.framework}-${m.control_ref}`} variant="outline">{m.framework} {m.control_ref}</Badge>)}
                          </p>
                        </div>
                        {draft && manage ? (
                          <span className="flex gap-1">
                            <ActionDialog trigger="Edit" title="Edit question" url={`/api/questionnaires/questions/${question.id}`} method="PATCH" fields={questionFields(question)} variant="ghost" />
                            <ActionButton url={`/api/questionnaires/questions/${question.id}`} method="DELETE" variant="ghost" confirm="Remove this question from the draft?">Remove</ActionButton>
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </Section>
        );
      })}
    </div>
  );
}
