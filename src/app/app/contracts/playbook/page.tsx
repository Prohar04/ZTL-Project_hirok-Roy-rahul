import type { Metadata } from "next";
import Link from "next/link";

import { Restricted } from "@/components/contracts/restricted";
import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog, type Field } from "@/components/shared/action-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Facts, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { contractsText } from "@/lib/i18n/contracts";
import { getContext } from "@/lib/tenancy/context";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: contractsText.playbook.title };

const fields = (entry?: Tables<"clause_playbooks">): Field[] => [
  { name: "title", label: "Clause name", required: true, defaultValue: entry?.title },
  { name: "required", label: "Required in every contract", type: "checkbox", defaultValue: entry?.required ?? true },
  { name: "preferred", label: "Preferred position", type: "textarea", required: true, defaultValue: entry?.preferred },
  { name: "acceptable", label: "Acceptable position", type: "textarea", required: true, defaultValue: entry?.acceptable },
  { name: "unacceptable", label: "Unacceptable position", type: "textarea", required: true, defaultValue: entry?.unacceptable },
  { name: "fallback_wording", label: "Fallback wording to propose", type: "textarea", required: true, defaultValue: entry?.fallback_wording },
  { name: "keywords", label: "Words that identify the clause", type: "textarea", defaultValue: entry?.keywords.join("\n"), help: "One per line." },
  { name: "unacceptable_patterns", label: "Phrases that make it unacceptable", type: "textarea", defaultValue: entry?.unacceptable_patterns.join("\n"), help: "One per line. Plain phrases or regular expressions." },
  { name: "preferred_patterns", label: "Phrases that make it preferred", type: "textarea", defaultValue: entry?.preferred_patterns.join("\n"), help: "One per line. Plain phrases or regular expressions." },
];

export default async function PlaybookPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <Restricted title={contractsText.playbook.title} />;
  const entries = await must(ctx.db.from("clause_playbooks").select("*").eq("workspace_id", ctx.workspace.id).order("title"));
  const manage = can(ctx.role, "contract.manage");
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={<Link href="/app/contracts">Contracts</Link>} title={contractsText.playbook.title} description={contractsText.playbook.description}>
        {manage ? (
          <ActionDialog
            trigger="Add clause" title="Add clause" url="/api/playbooks"
            fields={[{ name: "clause_type", label: "Clause key", required: true, help: "Lowercase with underscores, for example exit_assistance." }, ...fields()]}
          />
        ) : null}
      </PageHeader>
      {entries.length ? null : <EmptyState title="No playbook entries" description="Add the positions your contracts should be compared with." />}
      {entries.map((entry) => (
        <Section
          key={entry.id}
          title={entry.title}
          description={<Badge variant={entry.required ? "default" : "secondary"}>{entry.required ? "Required" : "Optional"}</Badge>}
          action={manage ? (
            <>
              <ActionDialog trigger="Edit" title={`Edit ${entry.title}`} url={`/api/playbooks/${entry.id}`} method="PATCH" variant="outline" fields={fields(entry)} />
              <ActionButton url={`/api/playbooks/${entry.id}`} method="DELETE" confirm={`Remove “${entry.title}” from the playbook?`} success="Removed">Delete</ActionButton>
            </>
          ) : null}
        >
          <Facts
            items={[
              ["Preferred", entry.preferred],
              ["Acceptable", entry.acceptable],
              ["Unacceptable", entry.unacceptable],
              ["Fallback wording", entry.fallback_wording],
              ["Identified by", entry.keywords.join(", ")],
              ["Unacceptable phrases", entry.unacceptable_patterns.join(", ")],
            ]}
          />
        </Section>
      ))}
      <p className="text-muted-foreground text-xs">{contractsText.notLegalAdvice}</p>
    </div>
  );
}
