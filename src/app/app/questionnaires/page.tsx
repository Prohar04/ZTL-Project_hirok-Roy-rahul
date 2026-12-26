import type { Metadata } from "next";
import Link from "next/link";

import { AssignDialog } from "@/components/questionnaires/assign-dialog";
import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { en } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: "Questionnaires" };

export default async function QuestionnairesPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={en.states.restricted} />;
  const ws = ctx.workspace.id;
  const [assignments, templates, vendors] = await Promise.all([
    must(ctx.db.from("questionnaire_assignments").select("id, title, status, due_date, reminder_count, vendor:vendors(name)").eq("workspace_id", ws).order("created_at", { ascending: false })),
    must(ctx.db.from("questionnaire_templates").select("id, name, domain, description, versions:questionnaire_versions(version, status)").eq("workspace_id", ws).order("name")),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).order("name")),
  ]);
  const manage = can(ctx.role, "questionnaire.manage");
  const published = templates.filter((t) => t.versions.some((v) => v.status === "published"));

  return (
    <div className="space-y-6">
      <PageHeader title={q.title} description={q.intro}>
        {manage ? (
          <>
            <ActionDialog
              trigger="New template" variant="outline" title="New template" url="/api/questionnaires/templates" success="Template created"
              fields={[
                { name: "name", label: "Name", required: true },
                { name: "domain", label: "Risk domain", type: "select", required: true, defaultValue: "security", options: ["security", "privacy", "financial", "resilience", "compliance", "sanctions", "esg", "concentration"] },
                { name: "description", label: "Description", type: "textarea" },
              ]}
            />
            <AssignDialog vendors={vendors} templates={published} />
          </>
        ) : null}
      </PageHeader>
      <Section title={q.assignments}>
        <DataTable
          resource="questionnaires"
          emptyTitle={q.noAssignments}
          columns={[
            { key: "vendor", label: "Vendor", filter: true },
            { key: "title", label: "Questionnaire", filter: true },
            { key: "status", label: "Status", type: "status", filter: true },
            { key: "due", label: "Due", type: "date" },
            { key: "reminders", label: "Reminders", type: "number" },
          ]}
          rows={assignments.map((a) => ({
            id: a.id, href: `/app/questionnaires/${a.id}`, vendor: a.vendor?.name, title: a.title, status: a.status, due: a.due_date, reminders: a.reminder_count,
          }))}
        />
      </Section>
      <Section title={q.templates}>
        {templates.length ? (
          <ul className="divide-y rounded-lg border text-sm">
            {templates.map((t) => {
              const latest = [...t.versions].sort((a, b) => b.version - a.version)[0];
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    <Link href={`/app/questionnaires/templates/${t.id}`} className="font-medium underline-offset-4 hover:underline">{t.name}</Link>
                    <span className="text-muted-foreground block text-xs">{t.description}</span>
                  </span>
                  <span className="flex items-center gap-2 text-xs">
                    {latest ? <>v{latest.version} <StatusBadge status={latest.status} /></> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState title={q.noTemplates} />}
      </Section>
    </div>
  );
}
