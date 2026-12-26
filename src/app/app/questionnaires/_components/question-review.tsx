import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { AiBadge, StatusBadge } from "@/components/shared/badges";
import { formatDate } from "@/lib/domain/dates";
import { q } from "@/lib/i18n/questionnaires";
import type { Citation, Flag } from "@/lib/questionnaires/logic";

type Props = {
  assignmentId: string;
  question: { id: string; text: string; required: boolean; evidence_type: string | null };
  visible: boolean;
  answer?: { value: string | null; ai_value: string | null; ai_confidence: number | null; ai_status: string; ai_citation: unknown };
  flags: Flag[];
  comments: { id: string; author_kind: string; author_name: string; body: string; is_clarification: boolean; created_at: string }[];
  files: { id: string; title: string }[];
  pageText?: string;
  canManage: boolean;
};

function highlighted(text: string, quote: string) {
  const at = text.indexOf(quote);
  if (at < 0) return text;
  return <>{text.slice(0, at)}<mark>{quote}</mark>{text.slice(at + quote.length)}</>;
}

/** One question, side by side: what the vendor said and what their documents say. */
export function QuestionReview({ assignmentId, question, visible, answer, flags, comments, files, pageText, canManage }: Props) {
  const citation = answer?.ai_citation as (Partial<Citation> & { method?: string }) | null | undefined;
  return (
    <li className="grid gap-4 p-4 md:grid-cols-2">
      <div className="space-y-2">
        <p className="font-medium">{question.text}{question.required ? <span aria-hidden> *</span> : null}</p>
        {visible ? (
          <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Vendor answer: </span>{answer?.value || "—"}</p>
        ) : <p className="text-muted-foreground">Not applicable: hidden by an earlier answer.</p>}
        {flags.length ? (
          <ul className="space-y-1">
            {flags.map((flag) => (
              <li key={flag.type} className="text-destructive flex items-start gap-1.5 text-xs">
                <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {flag.message}
              </li>
            ))}
          </ul>
        ) : null}
        {files.length ? (
          <p className="text-xs">Attached: {files.map((f) => <Link key={f.id} href={`/app/evidence/${f.id}`} className="mr-2 underline">{f.title}</Link>)}</p>
        ) : null}
        {comments.length ? (
          <ul className="bg-muted/50 space-y-1 rounded-lg p-2 text-xs">
            {comments.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{c.author_name}{c.author_kind === "vendor" ? " (vendor)" : ""}</span>
                {c.is_clarification ? " asked for clarification" : ""}: {c.body} <span className="text-muted-foreground">{formatDate(c.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {canManage ? (
          <ActionDialog
            trigger="Comment" variant="ghost" title="Comment on this question" url={`/api/questionnaires/assignments/${assignmentId}/comments`}
            values={{ questionId: question.id }} success="Sent"
            fields={[
              { name: "body", label: "Message", type: "textarea", required: true },
              { name: "clarification", label: "Ask the vendor to clarify and resubmit", type: "checkbox" },
            ]}
          />
        ) : null}
      </div>
      <div className="space-y-2 border-t pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4">
        {answer?.ai_value ? (
          <>
            <p className="flex flex-wrap items-center gap-2">
              <AiBadge provider={citation?.method} />
              <span className="font-medium">{answer.ai_value}</span>
              {answer.ai_confidence !== null ? <span className="text-muted-foreground text-xs">{Math.round(Number(answer.ai_confidence) * 100)}% confidence</span> : null}
              <StatusBadge status={answer.ai_status} />
            </p>
            {citation?.quote ? (
              <blockquote className="border-l-2 pl-3 text-xs">
                “{citation.quote}”
                <footer className="text-muted-foreground mt-1">
                  {citation.documentId ? <Link href={`/app/evidence/${citation.documentId}`} className="underline">{citation.documentTitle ?? "Document"}</Link> : citation.documentTitle}
                  {citation.page ? `, page ${citation.page}` : ""}
                </footer>
              </blockquote>
            ) : null}
            {pageText && citation?.quote ? (
              <details className="text-xs">
                <summary className="cursor-pointer underline">Show the document page</summary>
                <p tabIndex={0} className="bg-muted/50 mt-2 max-h-64 overflow-y-auto rounded-lg p-3 whitespace-pre-wrap">{highlighted(pageText, citation.quote)}</p>
              </details>
            ) : null}
            {answer.ai_status === "unconfirmed" && canManage ? (
              <span className="flex gap-2">
                <ActionButton url={`/api/questionnaires/assignments/${assignmentId}/answers`} body={{ questionId: question.id, accept: true }} variant="default">Accept</ActionButton>
                <ActionButton url={`/api/questionnaires/assignments/${assignmentId}/answers`} body={{ questionId: question.id, accept: false }}>Reject</ActionButton>
              </span>
            ) : null}
          </>
        ) : <p className="text-muted-foreground text-xs">{q.noSuggestion}</p>}
      </div>
    </li>
  );
}
