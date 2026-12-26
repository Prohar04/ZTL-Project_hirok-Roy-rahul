import type { Metadata } from "next";
import Link from "next/link";

import { AiResult } from "@/components/ai/result";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { loadTask, mayRead } from "@/lib/ai/history";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { ai } from "@/lib/i18n/ai";
import { en } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

import { AskForm } from "./_components/ask-form";

export const metadata: Metadata = { title: ai.command.title };

export default async function CommandPage({ searchParams }: { searchParams: Promise<{ q?: string; task?: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const { q, task } = await searchParams;
  const header = (
    <PageHeader title={ai.command.title} description={ai.command.description}>
      <Button asChild variant="outline" size="sm"><Link href="/app/knowledge">{ai.command.knowledge}</Link></Button>
      <Button asChild variant="outline" size="sm"><Link href="/app/autonomy">{ai.autonomy.title}</Link></Button>
    </PageHeader>
  );
  if (!can(ctx.role, "ai.use")) {
    return (
      <div className="space-y-6">
        {header}
        <Alert><AlertDescription>{en.states.restricted}</AlertDescription></Alert>
      </div>
    );
  }

  const [recent, selected] = await Promise.all([
    must(
      ctx.db.from("ai_tasks").select("id, prompt, status, input, created_at")
        .eq("workspace_id", ctx.workspace.id).not("prompt", "is", null).order("created_at", { ascending: false }).limit(10),
    ),
    task ? loadTask(ctx, task) : null,
  ]);

  return (
    <div className="space-y-6">
      {header}
      {ctx.workspace.ai_paused ? <Alert variant="destructive"><AlertDescription>{ai.command.paused}</AlertDescription></Alert> : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <AskForm key={q ?? ""} initial={q?.slice(0, 2000) ?? ""} disabled={ctx.workspace.ai_paused} />
          {selected ? <AiResult task={selected.task} actions={selected.actions} /> : null}
        </div>
        <Section title={ai.command.recent}>
          {recent.length ? (
            <ul className="space-y-3 text-sm">
              {recent.filter((r) => mayRead(ctx, r)).map((r) => (
                <li key={r.id} className="space-y-1">
                  <Link href={`/app/command?task=${r.id}`} aria-current={r.id === task ? "page" : undefined} className="underline-offset-4 hover:underline">{r.prompt}</Link>
                  <p className="text-muted-foreground flex items-center gap-2 text-xs">
                    <StatusBadge status={r.status} /> {formatDate(r.created_at, ctx.workspace.timezone)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={ai.command.none} description={ai.command.noneHint} />
          )}
        </Section>
      </div>
    </div>
  );
}
