"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/shared/badges";
import { Section } from "@/components/shared/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api/client";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { isVisible } from "@/lib/questionnaires/logic";
import type { PortalData } from "@/lib/questionnaires/portal";
import { acceptAttribute, MAX_UPLOAD_BYTES, putFile } from "@/lib/questionnaires/upload";

type Assignment = PortalData["assignments"][number];
type Question = Assignment["questions"][number];

export function PortalAssignment({ token, assignment }: { token: string; assignment: Assignment }) {
  const router = useRouter();
  const locked = ["submitted", "accepted"].includes(assignment.status);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(assignment.questions.filter((x) => x.value !== null).map((x) => [x.id, x.value!])));
  const [state, setState] = useState<"idle" | "saving" | "saved" | "unsaved">("idle");
  const [busy, setBusy] = useState(false);
  const changed = useRef<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Saves run one after another so an older one can never overwrite a newer one.
  const queue = useRef(Promise.resolve());

  const post = <T,>(body: object) =>
    apiFetch<T>("/api/portal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, assignmentId: assignment.id, ...body }) });

  function flush() {
    clearTimeout(timer.current);
    const pending = changed.current;
    changed.current = {};
    if (!Object.keys(pending).length) return queue.current;
    setState("saving");
    queue.current = queue.current.then(async () => {
      try {
        await post({ action: "save", answers: pending, submit: false });
        setState("saved");
      } catch (error) {
        // Kept for the next attempt.
        changed.current = { ...pending, ...changed.current };
        setState("unsaved");
        toast.error(error instanceof Error ? error.message : "Could not save.");
      }
    });
    return queue.current;
  }

  function answer(id: string, value: string) {
    setAnswers((current) => ({ ...current, [id]: value }));
    changed.current[id] = value;
    setState("unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1000);
  }

  // Warns before closing while something is still unsaved.
  useEffect(() => {
    if (state !== "unsaved" && state !== "saving") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  async function run(work: () => Promise<{ message?: string } | void>) {
    setBusy(true);
    try {
      const result = await work();
      if (result?.message) toast.success(result.message);
      router.refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const submit = () => run(async () => {
    await flush();
    return post<{ message: string }>({ action: "save", answers, submit: true });
  });

  async function upload(questionId: string | null, event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) return toast.error("Files are limited to 10 MB.");
    await run(async () => {
      const grant = await post<{ path: string; signedUrl: string }>({ action: "upload", mime: file.type, size: file.size });
      await putFile(grant.signedUrl, file);
      return post<{ message: string }>({ action: "uploaded", questionId, path: grant.path, fileName: file.name });
    });
    input.value = "";
  }

  async function comment(questionId: string | null, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (body && (await run(() => post<{ message: string }>({ action: "comment", questionId, body })))) form.reset();
  }

  const values = Object.fromEntries(assignment.questions.map((x) => [x.key, answers[x.id]]));
  const visible = assignment.questions.filter((x) => isVisible(x, values));
  const sections = [...new Set(visible.map((x) => x.section))];

  const messages = (questionId: string | null) => {
    const thread = assignment.comments.filter((c) => c.question_id === questionId);
    const id = `message-${questionId ?? assignment.id}`;
    return (
      <details className="text-xs" open={thread.length > 0}>
        <summary className="cursor-pointer underline">{q.portal.messages} ({thread.length})</summary>
        <ul className="my-2 space-y-1">
          {thread.map((c) => <li key={c.id}><span className="font-medium">{c.author_name}</span>: {c.body} <span className="text-muted-foreground">{formatDate(c.created_at)}</span></li>)}
        </ul>
        <form onSubmit={(e) => comment(questionId, e)} className="flex gap-2">
          <Label htmlFor={id} className="sr-only">Message</Label>
          <Input id={id} name="body" maxLength={4000} required />
          <Button type="submit" variant="outline" size="sm" disabled={busy}>{q.portal.send}</Button>
        </form>
      </details>
    );
  };

  const attachments = (questionId: string | null) => {
    const files = assignment.files.filter((f) => f.question_id === questionId);
    const id = `file-${questionId ?? assignment.id}`;
    return (
      <div className="space-y-1 text-xs">
        {files.map((f) => <p key={f.id}>📎 {f.title}</p>)}
        {locked ? null : (
          <>
            <Label htmlFor={id} className="text-xs">{q.portal.upload}</Label>
            <Input id={id} type="file" accept={acceptAttribute} disabled={busy} onChange={(e) => upload(questionId, e)} />
          </>
        )}
      </div>
    );
  };

  return (
    <Section title={assignment.title} description={<span className="flex items-center gap-2"><StatusBadge status={assignment.status} /> Due {formatDate(assignment.due_date)}</span>}>
      <div className="space-y-6">
        {locked ? <Alert><AlertDescription>{q.portal.locked}</AlertDescription></Alert> : null}
        {assignment.status === "clarification" ? <Alert variant="destructive"><AlertDescription>{q.portal.clarification}</AlertDescription></Alert> : null}
        {sections.map((section) => (
          <div key={section} className="space-y-4">
            <h3 className="border-b pb-1 text-sm font-semibold">{section}</h3>
            {visible.filter((x) => x.section === section).map((question) => (
              <div key={question.id} className="space-y-2">
                <AnswerField question={question} value={answers[question.id] ?? ""} disabled={locked} onChange={(value) => answer(question.id, value)} />
                {question.evidence_type ? <p className="text-muted-foreground text-xs">Please attach: {label(question.evidence_type)}</p> : null}
                {question.evidence_type ? attachments(question.id) : null}
                {messages(question.id)}
              </div>
            ))}
          </div>
        ))}
        <div className="space-y-3 border-t pt-4">
          {attachments(null)}
          {messages(null)}
          {locked ? null : (
            <div className="flex items-center justify-between gap-3">
              <p role="status" className="text-muted-foreground text-xs">
                {state === "saving" ? q.portal.saving : state === "saved" ? q.portal.saved : state === "unsaved" ? q.portal.unsaved : ""}
              </p>
              <Button onClick={submit} disabled={busy}>{q.portal.submit}</Button>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

function AnswerField({ question, value, disabled, onChange }: { question: Question; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const id = `q-${question.id}`;
  const options = question.type === "yes_no" ? ["yes", "no"] : question.type === "choice" ? question.options : null;
  const title = <>{question.text}{question.required ? <span aria-hidden> *</span> : null}</>;
  if (options) {
    return (
      <fieldset disabled={disabled} className="space-y-1">
        <legend className="text-sm font-medium">{title}</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {options.map((option) => (
            <label key={option} className="flex items-center gap-2">
              <input type="radio" className="size-4" name={id} value={option} checked={value === option} required={question.required} onChange={() => onChange(option)} />
              {question.type === "yes_no" ? label(option) : option}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{title}</Label>
      {question.type === "text" ? (
        <Textarea id={id} rows={3} maxLength={4000} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input id={id} type={question.type} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
