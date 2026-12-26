import Link from "next/link";

import { ActionDialog } from "@/components/shared/action-dialog";
import { SimulatedBadge, StatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/section";
import { can, type Role } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/domain/dates";
import { risk } from "@/lib/i18n/risk";
import type { Tables } from "@/types/database";

export type ScreeningMatch = Tables<"screening_matches"> & { vendors?: { name: string } | null };

export function ScreeningMatches({ matches, role }: { matches: ScreeningMatch[]; role: Role }) {
  if (!matches.length) return <EmptyState title={risk.panel.noMatches} />;
  return (
    <ul className="divide-y">
      {matches.map((match) => (
        <li key={match.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              {match.vendors ? <Link className="font-medium underline-offset-4 hover:underline" href={`/app/vendors/${match.vendor_id}`}>{match.vendors.name}</Link> : null}
              <span>resembles “{match.matched_name}”</span>
              <StatusBadge status={match.status} />
              {match.simulated ? <SimulatedBadge /> : null}
            </p>
            <p className="text-muted-foreground text-xs">
              {match.list_name} · similarity {Math.round(Number(match.score) * 100)}% · found {formatDate(match.created_at)}
              {match.reason ? ` · ${match.reason}` : ""}
            </p>
          </div>
          {match.status === "possible" && can(role, "screening.decide") ? (
            <ActionDialog
              trigger="Decide" title={`Decide match: ${match.matched_name}`} url={`/api/screening/${match.id}`} method="PATCH" submitLabel="Record decision"
              description="Compare identifiers first. Confirming raises the score to at least 90."
              fields={[
                { name: "decision", label: "Decision", type: "select", required: true, options: [{ value: "dismissed", label: "Not the same entity" }, { value: "confirmed", label: "Confirmed match" }] },
                { name: "reason", label: "Reason", type: "textarea", required: true },
              ]}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
