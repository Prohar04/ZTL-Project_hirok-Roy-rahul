import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/section";
import { locate } from "@/lib/contracts/cite";
import type { Tables } from "@/types/database";

type Props = { contractId: string; clauses: Tables<"contract_clauses">[]; versions: { id: string; version: number; pages: string[] }[]; manage: boolean };

const rank = ["missing", "unacceptable", "acceptable", "preferred"];

export function ClauseList({ contractId, clauses, versions, manage }: Props) {
  if (!clauses.length) return <EmptyState title="Not compared yet" description="Comparison runs once a document has been read." />;
  const url = `/api/contracts/${contractId}`;
  // Clauses carry a page but no version, so the newest version that contains the quote is the source.
  const source = (clause: Tables<"contract_clauses">) =>
    clause.quote && clause.page ? versions.find((v) => v.pages[clause.page! - 1] && locate(v.pages[clause.page! - 1], clause.quote!)) : undefined;
  return (
    <ul className="divide-y">
      {[...clauses].sort((a, b) => rank.indexOf(a.assessment) - rank.indexOf(b.assessment)).map((clause) => {
        const version = source(clause);
        return (
          <li key={clause.id} className="space-y-1.5 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium">{clause.title}</h3>
              <StatusBadge status={clause.assessment} />
              {clause.status === "open" ? null : <StatusBadge status={clause.status} />}
            </div>
            <p className="text-muted-foreground">{clause.explanation}</p>
            {clause.quote ? (
              <blockquote className="border-l-2 pl-2 text-xs">
                {clause.quote}
                {version ? <> <Link href={`?v=${version.id}&clause=${clause.id}#cite`} className="underline underline-offset-4">Version {version.version}, page {clause.page}</Link></> : null}
              </blockquote>
            ) : null}
            {(clause.assessment === "missing" || clause.assessment === "unacceptable") && clause.fallback_wording ? (
              <p className="text-xs"><span className="font-medium">Proposed fallback wording:</span> {clause.fallback_wording}</p>
            ) : null}
            {manage ? (
              <div className="flex flex-wrap gap-2">
                {clause.status === "open" ? (
                  <>
                    <ActionButton url={url} method="PATCH" body={{ action: "clause", clauseId: clause.id, status: "accepted" }} success="Accepted">Accept as is</ActionButton>
                    <ActionButton url={url} method="PATCH" body={{ action: "clause", clauseId: clause.id, status: "resolved" }} success="Resolved">Mark resolved</ActionButton>
                  </>
                ) : (
                  <ActionButton url={url} method="PATCH" body={{ action: "clause", clauseId: clause.id, status: "open" }} variant="ghost">Reopen</ActionButton>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
