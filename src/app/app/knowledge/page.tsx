import type { Metadata } from "next";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchKnowledge } from "@/lib/ai/knowledge";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import { ai } from "@/lib/i18n/ai";
import { en, label } from "@/lib/i18n/en";
import { getContext, rateLimit } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: ai.knowledge.title };

type Document = { title?: string; kind?: string; content?: string; retention_until?: string | null };
const documentFields = (d: Document): Field[] => [
  { name: "title", label: "Title", required: true, defaultValue: d.title },
  { name: "kind", label: "Kind", type: "select", required: true, defaultValue: d.kind ?? "policy", options: ["policy", "risk_appetite", "playbook", "decision", "document"] },
  { name: "content", label: "Content", type: "textarea", required: true, defaultValue: d.content },
  { name: "retention_until", label: "Keep until", type: "date", defaultValue: d.retention_until, help: "Leave empty to keep it." },
];
type Memory = { title?: string; content?: string; expires_on?: string | null };
const memoryFields = (m: Memory): Field[] => [
  { name: "title", label: "Title", required: true, defaultValue: m.title },
  { name: "content", label: "What to remember", type: "textarea", required: true, defaultValue: m.content },
  { name: "expires_on", label: "Forget after", type: "date", defaultValue: m.expires_on },
];

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  // Knowledge is for internal roles; row security returns nothing to a requester.
  if (!can(ctx.role, "ai.use")) {
    return (
      <div className="space-y-6">
        <PageHeader title={ai.knowledge.title} description={ai.knowledge.description} />
        <Alert><AlertDescription>{en.states.restricted}</AlertDescription></Alert>
      </div>
    );
  }
  const q = (await searchParams).q?.trim().slice(0, 300) ?? "";
  if (q) await rateLimit(ctx.sys(), `search-knowledge:${ctx.userId}`, 120, 3600);
  const [documents, memories, results] = await Promise.all([
    must(ctx.db.from("knowledge_documents").select("*").eq("workspace_id", ctx.workspace.id).order("title")),
    must(ctx.db.from("ai_memories").select("*").eq("workspace_id", ctx.workspace.id).order("created_at", { ascending: false })),
    q ? searchKnowledge(ctx, q, 8) : Promise.resolve([]),
  ]);
  const manage = can(ctx.role, "knowledge.manage");
  const now = today(ctx.workspace.timezone);
  const expired = (date: string | null) => Boolean(date && date < now);
  const anyExpired = documents.some((d) => expired(d.retention_until)) || memories.some((m) => expired(m.expires_on));

  return (
    <div className="space-y-6">
      <PageHeader title={ai.knowledge.title} description={ai.knowledge.description}>
        {manage && anyExpired ? <ActionButton url="/api/knowledge?expired=1" method="DELETE" confirm="Delete every document and note past its retention date?" variant="destructive">{ai.knowledge.purge}</ActionButton> : null}
      </PageHeader>
      <p className="text-muted-foreground text-xs">{ai.knowledge.retention}</p>

      <form role="search" className="flex gap-2" action="/app/knowledge">
        <Input name="q" aria-label={ai.knowledge.search} placeholder={`${ai.knowledge.search}…`} defaultValue={q} maxLength={300} />
        <Button type="submit">{en.actions.search}</Button>
      </form>
      {q ? (
        <Section title={`Results for “${q}”`}>
          {results.length ? (
            <ul className="space-y-3 text-sm">
              {results.map((r) => (
                <li key={r.id}>
                  <a href={`#${r.id}`} className="font-medium underline underline-offset-4">{r.title}</a>
                  <p className="text-muted-foreground">{r.text.slice(0, 300)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={ai.knowledge.noResults} />
          )}
        </Section>
      ) : null}

      <Section title={ai.knowledge.documents} action={manage ? <ActionDialog trigger="Add document" title="Add document" url="/api/knowledge" fields={documentFields({})} /> : undefined}>
        {documents.length ? (
          <ul className="divide-y">
            {documents.map((d) => (
              <li key={d.id} id={d.id} className="scroll-mt-24 space-y-2 py-3 text-sm first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{d.title}</h3>
                  <Badge variant="secondary">{label(d.kind)}</Badge>
                  {d.retention_until ? <Badge variant={expired(d.retention_until) ? "destructive" : "outline"}>{expired(d.retention_until) ? "Expired" : "Keep until"} {formatDate(d.retention_until)}</Badge> : null}
                </div>
                <details>
                  <summary className="text-muted-foreground cursor-pointer">Read</summary>
                  <p className="mt-2 whitespace-pre-wrap">{d.content}</p>
                </details>
                {manage ? (
                  <div className="flex gap-2">
                    <ActionDialog trigger="Edit" title={`Edit ${d.title}`} variant="outline" url={`/api/knowledge?id=${d.id}`} method="PATCH" fields={documentFields(d)} />
                    <ActionButton url={`/api/knowledge?id=${d.id}`} method="DELETE" confirm={`Delete "${d.title}"? The assistant will no longer quote it.`}>Delete</ActionButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={ai.knowledge.noDocuments} description="Add your risk appetite or a policy so the assistant can quote it." />
        )}
      </Section>

      <Section title={ai.knowledge.memory} action={manage ? <ActionDialog trigger="Add note" title="Add note" url="/api/memory" fields={memoryFields({})} /> : undefined}>
        {memories.length ? (
          <ul className="divide-y">
            {memories.map((m) => (
              <li key={m.id} id={m.id} className="scroll-mt-24 space-y-2 py-3 text-sm first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{m.title}</h3>
                  {m.expires_on ? <Badge variant={expired(m.expires_on) ? "destructive" : "outline"}>{expired(m.expires_on) ? "Expired" : "Forget after"} {formatDate(m.expires_on)}</Badge> : null}
                </div>
                <p className="whitespace-pre-wrap">{m.content}</p>
                <p className="text-muted-foreground text-xs">Added by {m.source} on {formatDate(m.created_at.slice(0, 10))}</p>
                {manage ? (
                  <div className="flex gap-2">
                    <ActionDialog trigger="Edit" title={`Edit ${m.title}`} variant="outline" url={`/api/memory?id=${m.id}`} method="PATCH" fields={memoryFields(m)} />
                    <ActionButton url={`/api/memory?id=${m.id}`} method="DELETE" confirm={`Delete "${m.title}"?`}>Delete</ActionButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={ai.knowledge.noMemory} />
        )}
      </Section>
    </div>
  );
}
