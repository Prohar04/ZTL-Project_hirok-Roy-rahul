import type { Metadata } from "next";
import Link from "next/link";

import { PortalLinks } from "@/components/questionnaires/portal-links";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section, Stat } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { en } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { loadAssignment } from "@/lib/questionnaires/data";
import { answerFlags, isVisible, type Citation } from "@/lib/questionnaires/logic";
import { getContext } from "@/lib/tenancy/context";

import { QuestionReview } from "../_components/question-review";

export const metadata: Metadata = { title: "Questionnaire review" };
export const maxDuration = 120;

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={en.states.restricted} />;
  const { id } = await params;
  const ws = ctx.workspace.id;
  const { assignment, questions, answers, evidence } = await loadAssignment(ctx.db, ws, id);
  const cited = [...new Set(answers.map((a) => (a.ai_citation as Partial<Citation> | null)?.documentId).filter((d): d is string => Boolean(d)))];
  const [comments, documents, links] = await Promise.all([
    must(ctx.db.from("comments").select("*").eq("workspace_id", ws).eq("assignment_id", id).order("created_at")),
    cited.length ? must(ctx.db.from("evidence_documents").select("id, pages").eq("workspace_id", ws).in("id", cited)) : [],
    must(ctx.db.from("portal_links").select("id, label, expires_at, revoked_at, last_used_at").eq("workspace_id", ws).eq("vendor_id", assignment.vendor_id).order("created_at", { ascending: false }).limit(10)),
  ]);

  const manage = can(ctx.role, "questionnaire.manage");
  const asOf = today(ctx.workspace.timezone);
  const values = Object.fromEntries(questions.map((x) => [x.key, answers.find((a) => a.question_id === x.id)?.value]));
  const rows = questions.map((question) => {
    const answer = answers.find((a) => a.question_id === question.id);
    const visible = isVisible(question, values);
    const citation = answer?.ai_citation as Partial<Citation> | null | undefined;
    const pages = documents.find((d) => d.id === citation?.documentId)?.pages as string[] | undefined;
    return { question, answer, visible, flags: visible ? answerFlags(question, answer, evidence, asOf) : [], pageText: pages?.[(citation?.page ?? 1) - 1] };
  });
  const applicable = rows.filter((r) => r.visible);
  const api = `/api/questionnaires/assignments/${id}`;
  const settled = assignment.status === "accepted";

  return (
    <div className="space-y-6">
      <PageHeader
        title={assignment.title}
        eyebrow={<Link href={`/app/vendors/${assignment.vendor_id}`} className="underline">{assignment.vendor?.name}</Link>}
        description={<span className="flex items-center gap-2"><StatusBadge status={assignment.status} /> Due {formatDate(assignment.due_date)} · {assignment.reminder_count} reminder(s)</span>}
      >
        {manage && !settled ? (
          <>
            <ActionDialog trigger="Due date" variant="outline" title="Change due date" url={api} values={{ action: "due" }} success="Due date changed"
              fields={[{ name: "dueDate", label: "Due date", type: "date", required: true, defaultValue: assignment.due_date }]} />
            <ActionButton url={api} body={{ action: "prefill" }}>Propose answers from evidence</ActionButton>
            <ActionDialog trigger="Request clarification" variant="outline" title="Request clarification" url={`${api}/comments`} values={{ clarification: true }} success="Sent"
              fields={[{ name: "body", label: "What needs clarifying?", type: "textarea", required: true }]} />
            {assignment.status === "submitted" ? <ActionButton url={api} body={{ action: "accept" }} variant="default">Accept</ActionButton>
              : <ActionButton url={api} body={{ action: "remind" }}>Send reminder</ActionButton>}
          </>
        ) : null}
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Answered" value={`${applicable.filter((r) => r.answer?.value).length}/${applicable.length}`} />
        <Stat label="Flagged" value={applicable.filter((r) => r.flags.length).length} />
        <Stat label="Awaiting your review" value={rows.filter((r) => r.answer?.ai_status === "unconfirmed").length} />
        <Stat label="Evidence on file" value={evidence.length} />
      </div>
      <Section title="Answers and evidence" description={q.suggestionNote}>
        {rows.length ? (
          <ul className="divide-y rounded-lg border text-sm">
            {rows.map((row) => (
              <QuestionReview
                key={row.question.id}
                assignmentId={id}
                {...row}
                comments={comments.filter((c) => c.question_id === row.question.id)}
                files={evidence.filter((e) => e.assignment_id === id && e.question_id === row.question.id)}
                canManage={manage && !settled}
              />
            ))}
          </ul>
        ) : <EmptyState title={q.noQuestions} />}
      </Section>
      {comments.some((c) => !c.question_id) ? (
        <Section title={q.portal.messages}>
          <ul className="space-y-2 text-sm">
            {comments.filter((c) => !c.question_id).map((c) => (
              <li key={c.id}>
                <span className="font-medium">{c.author_name}{c.author_kind === "vendor" ? " (vendor)" : ""}</span>: {c.body}
                <span className="text-muted-foreground text-xs"> {formatDate(c.created_at)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section title="Vendor portal">
        <PortalLinks vendorId={assignment.vendor_id} links={links} canManage={can(ctx.role, "portal.manage")} />
      </Section>
    </div>
  );
}
