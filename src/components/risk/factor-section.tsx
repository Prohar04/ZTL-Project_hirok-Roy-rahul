import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { AiBadge, StatusBadge } from "@/components/shared/badges";
import { Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can, type Role } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/domain/dates";
import { computeScore, type Conditions, type Factor, type FactorValue } from "@/lib/domain/scoring";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import type { Tables } from "@/types/database";

import { WhatIf } from "./what-if";

type Props = { vendorId: string; factors: Factor[]; values: Tables<"risk_factor_values">[]; conditions: Conditions; asOf: string; role: Role };

/** Every factor with its weight, value, contribution and source, plus proposals awaiting a reviewer. */
export function FactorSection({ vendorId, factors, values, conditions, asOf, role }: Props) {
  const accepted: FactorValue[] = values.filter((v) => v.status === "accepted").map((v) => ({
    factor_key: v.factor_key, value: v.value, source: v.source, observed_at: v.observed_at, expires_at: v.expires_at, confidence: v.confidence,
  }));
  const { breakdown } = computeScore(factors, accepted, conditions, asOf);
  const proposals = values.filter((v) => v.status === "proposed");
  const manage = can(role, "assessment.manage");
  const labelOf = (key: string) => factors.find((f) => f.key === key)?.label ?? label(key);

  return (
    <Section
      title={risk.panel.factors}
      action={manage ? (
        <>
          <ActionButton url="/api/risk/factors" body={{ action: "suggest", vendorId }}>Propose from evidence</ActionButton>
          <ActionDialog
            trigger="Set a value" title="Set a factor value" url="/api/risk/factors" values={{ action: "add", vendorId }}
            description="0 is lowest risk, 100 is highest."
            fields={[
              { name: "factor_key", label: "Factor", type: "select", required: true, options: factors.map((f) => ({ value: f.key, label: f.label })) },
              { name: "value", label: "Value (0-100)", type: "number", required: true },
              { name: "source", label: "Source", required: true, help: "What this judgement rests on." },
              { name: "expires_at", label: "Valid until", type: "date" },
            ]}
          />
        </>
      ) : null}
    >
      <div className="space-y-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {["Factor", "Weight", "Value", "Contribution", "Source", "Observed"].map((heading) => <TableHead key={heading}>{heading}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {breakdown.map((row) => (
                <TableRow key={row.key}>
                  <TableCell className="whitespace-normal">
                    {row.label}
                    <span className="text-muted-foreground block text-xs">{label(row.domain)}</span>
                  </TableCell>
                  <TableCell className="tabular-nums">{row.weight}</TableCell>
                  <TableCell className="tabular-nums">
                    {row.value}
                    {row.status === "known" ? null : <Badge variant="outline" className="ml-2">{row.status === "expired" ? "Expired" : "Unknown"}</Badge>}
                  </TableCell>
                  <TableCell className="tabular-nums">{row.contribution.toFixed(2)}</TableCell>
                  <TableCell className="max-w-64 text-xs whitespace-normal">{row.source ?? "No value on file, so the cautious default applies"}</TableCell>
                  <TableCell className="text-xs">{formatDate(row.observed_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {proposals.length ? (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">{risk.panel.proposals}</h3>
            <ul className="divide-y rounded-lg border px-3">
              {proposals.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    {labelOf(p.factor_key)}: <strong className="tabular-nums">{p.value}</strong>
                    <AiBadge provider={p.proposed_by === "ai" ? "model" : "rules"} />
                    <StatusBadge status={p.status} />
                    <span className="text-muted-foreground text-xs">{p.source}{p.confidence === null ? "" : ` · confidence ${Math.round(Number(p.confidence) * 100)}%`}</span>
                  </span>
                  {manage ? (
                    <span className="flex gap-2">
                      <ActionButton url={`/api/risk/factors/${p.id}`} method="PATCH" body={{ accept: true }} variant="default">Accept</ActionButton>
                      <ActionButton url={`/api/risk/factors/${p.id}`} method="PATCH" body={{ accept: false }}>Reject</ActionButton>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <WhatIf factors={factors} values={accepted} conditions={conditions} asOf={asOf} />
      </div>
    </Section>
  );
}
