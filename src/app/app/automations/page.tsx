import type { Metadata } from "next";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can, roles } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import { actions, triggerFields, triggers } from "@/lib/monitoring/rules";
import { getContext } from "@/lib/tenancy/context";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: risk.automations.title };

const conditionFields = [...new Set(Object.values(triggerFields).flat())];

function ruleFields(rule?: Tables<"automation_rules">): Field[] {
  return [
    { name: "name", label: "Name", required: true, defaultValue: rule?.name },
    { name: "trigger", label: "When", type: "select", required: true, options: [...triggers], defaultValue: rule?.trigger },
    {
      name: "condition_field", label: "Only if this field", type: "select", options: conditionFields, defaultValue: rule?.condition_field,
      help: triggers.map((t) => `${label(t)}: ${triggerFields[t].join(", ")}`).join(" · "),
    },
    { name: "condition_value", label: "Equals", defaultValue: rule?.condition_value, help: "The stored value, for example critical, breach or suspended." },
    { name: "action", label: "Then", type: "select", required: true, options: [...actions], defaultValue: rule?.action },
    { name: "action_title", label: "Task, notice or assessment title", required: true, defaultValue: rule?.action_title },
    { name: "action_role", label: "Assigned to role", type: "select", required: true, options: [...roles], defaultValue: rule?.action_role ?? "risk_analyst" },
    { name: "enabled", label: "Enabled", type: "checkbox", defaultValue: rule?.enabled ?? true },
  ];
}

export default async function AutomationsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const manage = can(ctx.role, "automation.manage");
  const header = (
    <PageHeader title={risk.automations.title} description={risk.automations.description}>
      {manage ? <ActionDialog trigger="New rule" variant="default" title="New automation rule" url="/api/automations" fields={ruleFields()} /> : null}
    </PageHeader>
  );
  if (ctx.role === "requester") return <div className="space-y-6">{header}<EmptyState title={risk.restricted} /></div>;

  const [rules, executions] = await Promise.all([
    must(ctx.db.from("automation_rules").select("*").eq("workspace_id", ctx.workspace.id).order("name")),
    must(ctx.db.from("automation_executions").select("*, automation_rules(name)").eq("workspace_id", ctx.workspace.id).order("created_at", { ascending: false }).limit(50)),
  ]);

  return (
    <div className="space-y-6">
      {header}
      <Section title={risk.automations.rules}>
        {rules.length ? (
          <ul className="divide-y">
            {rules.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    {rule.name} <StatusBadge status={rule.enabled ? "active" : "disabled"} />
                  </p>
                  <p className="text-muted-foreground text-xs">
                    When {label(rule.trigger).toLowerCase()}
                    {rule.condition_field ? ` and ${rule.condition_field} is ${rule.condition_value}` : ""}, {label(rule.action).toLowerCase()} “{rule.action_title}” for {label(rule.action_role)}
                  </p>
                </div>
                {manage ? (
                  <div className="flex flex-wrap gap-2">
                    <ActionButton url={`/api/automations/${rule.id}`} method="PATCH" body={{ enabled: !rule.enabled }}>{rule.enabled ? "Disable" : "Enable"}</ActionButton>
                    <ActionDialog trigger="Edit" variant="outline" title={`Edit rule: ${rule.name}`} url={`/api/automations/${rule.id}`} method="PATCH" fields={ruleFields(rule)} />
                    <ActionButton url={`/api/automations/${rule.id}`} method="DELETE" variant="ghost" confirm={`Delete “${rule.name}” and its execution log? The audit log keeps the change.`}>Delete</ActionButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={risk.automations.noRules} />
        )}
      </Section>
      <Section title={risk.automations.log}>
        {executions.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>{["Rule", "Result", "Event", "When"].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow>
              </TableHeader>
              <TableBody>
                {executions.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-normal">{e.automation_rules?.name}</TableCell>
                    <TableCell className="whitespace-normal"><StatusBadge status={e.status} />{e.detail ? <span className="text-destructive block text-xs">{e.detail}</span> : null}</TableCell>
                    <TableCell className="text-muted-foreground max-w-64 truncate text-xs" title={e.event_key}>{e.event_key}</TableCell>
                    <TableCell className="text-xs">{formatDate(e.created_at, ctx.workspace.timezone)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState title={risk.automations.noLog} />
        )}
      </Section>
    </div>
  );
}
