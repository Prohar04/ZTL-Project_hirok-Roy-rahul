import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AiResult } from "@/components/ai/result";
import { ActionButton } from "@/components/shared/action-button";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { loadTask } from "@/lib/ai/history";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { ai } from "@/lib/i18n/ai";
import { label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "AI execution" };

const json = (value: unknown) => (
  <pre className="bg-muted max-h-80 overflow-auto rounded-lg p-3 text-xs whitespace-pre-wrap" tabIndex={0}>{JSON.stringify(value, null, 2)}</pre>
);

export default async function ExecutionPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return null;
  const loaded = await loadTask(ctx, (await params).id);
  if (!loaded) notFound();
  const { task, actions } = loaded;
  const staff = await must(ctx.db.from("staff").select("id, name").eq("workspace_id", ctx.workspace.id));
  const name = (id: string | null) => staff.find((s) => s.id === id)?.name;
  const output = task.output as { calls?: unknown; blocks?: unknown };

  return (
    <div className="space-y-6">
      <PageHeader title="AI execution" eyebrow={<Link href="/app/autonomy">{ai.autonomy.title}</Link>} description={task.prompt ?? label(task.kind)} />
      <Section title="Log">
        <Facts
          columns={3}
          items={[
            ["Agent", label(task.agent)], ["Task", label(task.kind)], ["Status", label(task.status)],
            ["Engine", task.provider === "model" ? "Model" : "Deterministic rules"], ["Model", task.model], ["Prompt version", task.prompt_version],
            ["Asked by", name(task.created_by)], ["When", formatDate(task.created_at, ctx.workspace.timezone)], ["Tokens", task.tokens],
            ["Estimated cost (USD)", Number(task.cost).toFixed(4)], ["Model error", task.error], ["Reviewer", name(task.reviewer_id)],
          ]}
        />
      </Section>
      {task.prompt ? <AiResult task={task} actions={actions} /> : null}
      <Section title="Inputs">{json(task.input)}</Section>
      <Section title="Tool calls">{json(output.calls ?? [])}</Section>
      <Section title="Output">{json(output.blocks ?? task.output)}</Section>
      {can(ctx.role, "ai.use") ? (
        <Section title="Review" description={task.review_verdict ? `Current verdict: ${label(task.review_verdict)}` : "Not reviewed yet."}>
          <div className="flex flex-wrap gap-2">
            {(["correct", "needs_work", "incorrect"] as const).map((verdict) => (
              <ActionButton key={verdict} url={`/api/ai/tasks/${task.id}`} method="PATCH" body={{ verdict }}>{label(verdict)}</ActionButton>
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  );
}
