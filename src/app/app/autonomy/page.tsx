import type { Metadata } from "next";

import { ActionList } from "@/components/ai/action-list";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { actionCategories, agents, alwaysHuman, DEFAULT_POLICY, tiers } from "@/lib/ai/autonomy";
import { mayRead } from "@/lib/ai/history";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { ai } from "@/lib/i18n/ai";
import { en, label } from "@/lib/i18n/en";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: ai.autonomy.title };

const options = (values: readonly string[]) => values.map((value) => ({ value, label: label(value) }));
type Defaults = { agent?: string; vendor_tier?: string; action_category?: string; level?: number; confidence_threshold?: number };
const fields = (value: Defaults): Field[] => [
  { name: "action_category", label: "Action category", type: "select", options: options(actionCategories), required: true, defaultValue: value.action_category },
  { name: "agent", label: "Agent", type: "select", options: options(["any", ...agents]), required: true, defaultValue: value.agent ?? "any" },
  { name: "vendor_tier", label: "Vendor tier", type: "select", options: options(["any", ...tiers]), required: true, defaultValue: value.vendor_tier ?? "any" },
  { name: "level", label: "Level", type: "select", options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: ai.autonomy.levels[n] })), required: true, defaultValue: String(value.level ?? DEFAULT_POLICY.level), help: ai.autonomy.messaging },
  { name: "confidence_threshold", label: "Confidence threshold (0 to 1)", type: "number", defaultValue: value.confidence_threshold ?? DEFAULT_POLICY.confidence_threshold, help: "Below this, level 4 still asks for approval." },
];

export default async function AutonomyPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (!can(ctx.role, "ai.use")) {
    return (
      <div className="space-y-6">
        <PageHeader title={ai.autonomy.title} description={ai.autonomy.description} />
        <Alert><AlertDescription>{en.states.restricted}</AlertDescription></Alert>
      </div>
    );
  }
  const ws = ctx.workspace.id;
  const [policies, pending, tasks, staff] = await Promise.all([
    must(ctx.db.from("ai_policies").select("*").eq("workspace_id", ws).order("action_category")),
    must(ctx.db.from("ai_actions").select("*").eq("workspace_id", ws).in("status", ["pending_approval", "failed"]).order("created_at", { ascending: false }).limit(25)),
    must(ctx.db.from("ai_tasks").select("id, agent, kind, prompt, status, provider, model, review_verdict, created_by, input, created_at").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(300)),
    must(ctx.db.from("staff").select("id, name").eq("workspace_id", ws)),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const configure = can(ctx.role, "ai.configure");
  const when = (value: string) => new Date(value).toLocaleString("sv-SE", { timeZone: ctx.workspace.timezone }).slice(0, 16);

  return (
    <div className="space-y-6">
      <PageHeader title={ai.autonomy.title} description={ai.autonomy.description}>
        {configure ? (
          ctx.workspace.ai_paused ? (
            <ActionButton url="/api/autonomy/pause" body={{ paused: false }} variant="default">{ai.autonomy.resume}</ActionButton>
          ) : (
            <ActionButton url="/api/autonomy/pause" body={{ paused: true }} variant="destructive" confirm={ai.autonomy.pauseConfirm}>{ai.autonomy.pause}</ActionButton>
          )
        ) : null}
      </PageHeader>
      {ctx.workspace.ai_paused ? <Alert variant="destructive"><AlertDescription>{ai.command.paused}</AlertDescription></Alert> : null}

      <Section title={ai.autonomy.approvals}>
        {pending.length ? <ActionList actions={pending} /> : <EmptyState title={ai.autonomy.noApprovals} />}
      </Section>

      <Section
        title={ai.autonomy.policies}
        description={ai.autonomy.policiesHint}
        action={configure ? <ActionDialog trigger="Add policy" title="Add policy" url="/api/autonomy/policies" fields={fields({})} /> : undefined}
      >
        {policies.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead><TableHead>Agent</TableHead><TableHead>Vendor tier</TableHead>
                  <TableHead>Level</TableHead><TableHead>Threshold</TableHead><TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{label(p.action_category)}</TableCell>
                    <TableCell>{label(p.agent)}</TableCell>
                    <TableCell>{label(p.vendor_tier)}</TableCell>
                    <TableCell>{ai.autonomy.levels[p.level]}</TableCell>
                    <TableCell className="tabular-nums">{Number(p.confidence_threshold)}</TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      {configure ? (
                        <>
                          <ActionDialog trigger="Edit" title="Edit policy" variant="outline" url="/api/autonomy/policies" fields={fields({ ...p, confidence_threshold: Number(p.confidence_threshold) })} />
                          <ActionButton url={`/api/autonomy/policies?id=${p.id}`} method="DELETE" confirm="Remove this policy? A less specific rule, or approval, then applies.">Remove</ActionButton>
                        </>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState title="No policies" description="Every action the assistant proposes waits for approval." />
        )}
      </Section>

      <Section title={ai.autonomy.human} description="The assistant has no tool for these, at any level.">
        <ul className="grid list-disc gap-1 pl-5 text-sm sm:grid-cols-2">
          {alwaysHuman.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg">{ai.autonomy.history}</h2>
        <DataTable
          resource="ai_history"
          emptyTitle={ai.autonomy.noHistory}
          columns={[
            { key: "request", label: "Request" }, { key: "when", label: "When" }, { key: "by", label: "Asked by", filter: true },
            { key: "agent", label: "Agent", type: "code", filter: true }, { key: "status", label: "Status", type: "status", filter: true },
            { key: "provider", label: "Engine", filter: true }, { key: "verdict", label: "Review", type: "code" },
          ]}
          rows={tasks.filter((t) => mayRead(ctx, t)).map((t) => ({
            id: t.id, href: `/app/autonomy/${t.id}`, request: t.prompt ?? label(t.kind), when: when(t.created_at),
            by: t.created_by ? (names.get(t.created_by) ?? "—") : "System", agent: t.agent, status: t.status,
            provider: t.provider === "model" ? (t.model ?? "Model") : "Rules", verdict: t.review_verdict,
          }))}
        />
      </section>
    </div>
  );
}
