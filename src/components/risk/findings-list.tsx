import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { AiBadge, RiskBadge, StatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/section";
import { can, type Role } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import { severities } from "@/lib/risk/pure";
import type { Tables } from "@/types/database";

export type FindingWithRelations = Tables<"findings"> & {
  remediation_actions: Tables<"remediation_actions">[];
  risk_exceptions: Tables<"risk_exceptions">[];
};
export type Person = { id: string; name: string; role: string };

export const personOptions = (people: Person[]) => people.map((p) => ({ value: p.id, label: `${p.name} (${label(p.role)})` }));

type Props = { findings: FindingWithRelations[]; people: Person[]; role: Role; staffId: string };

export function FindingsList({ findings, people, role, staffId }: Props) {
  if (!findings.length) return <EmptyState title={risk.panel.noFindings} />;
  const name = (id: string | null) => people.find((p) => p.id === id)?.name ?? "Unassigned";
  const manage = can(role, "finding.manage");

  return (
    <ul className="divide-y">
      {findings.map((finding) => {
        const url = `/api/findings/${finding.id}`;
        const citation = finding.citation as { quote?: string; page?: number; title?: string; evidence_id?: string } | null;
        const open = finding.status === "open" || finding.status === "remediation";
        return (
          <li key={finding.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">{finding.title}</h3>
              <RiskBadge level={finding.severity} />
              <StatusBadge status={finding.status} />
              {finding.source === "ai" ? <AiBadge>AI drafted</AiBadge> : finding.source === "rules" ? <AiBadge provider="rules" /> : null}
            </div>
            {finding.description ? <p className="text-muted-foreground text-sm">{finding.description}</p> : null}
            {citation?.quote ? (
              <blockquote className="border-l-2 pl-3 text-xs">
                “{citation.quote}”{" "}
                <a className="underline" href={`/app/evidence/${citation.evidence_id}`}>{citation.title}, page {citation.page}</a>
              </blockquote>
            ) : null}
            <p className="text-muted-foreground text-xs">
              {label(finding.domain)} · {name(finding.owner_id)} · due {formatDate(finding.due_date)}
              {finding.confidence === null ? "" : ` · confidence ${Math.round(Number(finding.confidence) * 100)}%`}
              {finding.confirmed_by ? ` · confirmed by ${name(finding.confirmed_by)}` : ""}
            </p>

            {finding.remediation_actions.map((action) => (
              <div key={action.id} className="flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge status={action.status} />
                <span>{action.title}</span>
                <span className="text-muted-foreground text-xs">{name(action.owner_id)}, due {formatDate(action.due_date)}</span>
                {manage && action.status !== "done" ? (
                  <ActionButton url={`/api/findings/remediation/${action.id}`} method="PATCH" body={{ status: action.status === "open" ? "in_progress" : "done" }} variant="ghost">
                    {action.status === "open" ? "Start" : "Mark done"}
                  </ActionButton>
                ) : null}
              </div>
            ))}
            {finding.risk_exceptions.map((exception) => (
              <p key={exception.id} className="flex flex-wrap items-center gap-2 text-xs">
                Exception <StatusBadge status={exception.status} /> until {formatDate(exception.expires_at)}
                {exception.accepted_by ? `, decided by ${name(exception.accepted_by)}` : `, requested by ${name(exception.requested_by)}`}: {exception.rationale}
              </p>
            ))}

            <div className="flex flex-wrap gap-2">
              {manage && finding.status === "draft" ? (
                <ActionButton url={url} method="PATCH" body={{ action: "confirm" }} variant="default" success="Finding confirmed">Confirm</ActionButton>
              ) : null}
              {manage && (finding.status === "draft" || open) ? (
                <ActionButton url={url} method="PATCH" body={{ action: "dismiss" }} confirm={`Dismiss “${finding.title}”? It stays in the audit log.`}>Dismiss</ActionButton>
              ) : null}
              {manage && open ? (
                <ActionDialog
                  trigger="Add remediation" title="Add remediation action" url={url} method="PATCH" values={{ action: "remediate" }}
                  fields={[
                    { name: "title", label: "Action", required: true },
                    { name: "owner_id", label: "Owner", type: "select", options: personOptions(people) },
                    { name: "due_date", label: "Due date", type: "date" },
                    { name: "notes", label: "Notes", type: "textarea" },
                  ]}
                />
              ) : null}
              {manage && open ? (
                <ActionDialog
                  trigger="Edit" variant="ghost" title="Severity and owner" url={url} method="PATCH" values={{ action: "assign" }}
                  fields={[
                    { name: "severity", label: "Severity", type: "select", options: [...severities], required: true, defaultValue: finding.severity },
                    { name: "owner_id", label: "Owner", type: "select", options: personOptions(people), defaultValue: finding.owner_id },
                    { name: "due_date", label: "Due date", type: "date", defaultValue: finding.due_date },
                  ]}
                />
              ) : null}
              {can(role, "exception.request") && open ? (
                <ActionDialog
                  trigger="Request exception" title="Request a time-limited exception" url="/api/exceptions" values={{ findingId: finding.id }}
                  description="The person you name accepts or rejects the risk in My Tasks. You cannot accept your own request."
                  fields={[
                    { name: "rationale", label: "Why the risk can be accepted", type: "textarea", required: true },
                    { name: "expiresAt", label: "Expires", type: "date", required: true },
                    { name: "acceptorId", label: "Acceptor", type: "select", required: true, options: personOptions(people.filter((p) => p.id !== staffId && p.role !== "requester")) },
                  ]}
                />
              ) : null}
              {manage && (open || finding.status === "accepted") ? (
                <ActionButton url={url} method="PATCH" body={{ action: "close" }} variant="ghost" confirm="Close this finding as resolved?">Close</ActionButton>
              ) : null}
              {manage && (finding.status === "closed" || finding.status === "dismissed") ? (
                <ActionButton url={url} method="PATCH" body={{ action: "reopen" }} variant="ghost">Reopen</ActionButton>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
