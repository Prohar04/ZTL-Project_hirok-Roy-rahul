"use client";

import { useState } from "react";

import { RiskBadge, SimulatedBadge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { computeScore, type Conditions, type Factor, type FactorValue } from "@/lib/domain/scoring";
import { risk } from "@/lib/i18n/risk";

type Props = { factors: Factor[]; values: FactorValue[]; conditions: Conditions; asOf: string };

/** Runs the real formula in the browser on hypothetical values. Nothing is sent to the server. */
export function WhatIf({ factors, values, conditions, asOf }: Props) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const current = computeScore(factors, values, conditions, asOf);
  const hypothetical = Object.entries(edits)
    .filter(([, value]) => value !== "")
    .map(([key, value]) => ({ factor_key: key, value: Math.min(100, Math.max(0, Number(value))), source: "What-if", observed_at: "9999", expires_at: null, confidence: 1 }));
  const changed = new Set(hypothetical.map((h) => h.factor_key));
  const simulated = computeScore(factors, [...values.filter((v) => !changed.has(v.factor_key)), ...hypothetical], conditions, asOf);

  return (
    <details className="rounded-lg border p-4">
      <summary className="cursor-pointer text-sm font-medium">{risk.panel.whatIf}</summary>
      <div className="mt-3 space-y-3">
        <p className="text-muted-foreground text-xs">{risk.panel.whatIfHint}</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {current.breakdown.map((row) => (
            <label key={row.key} className="space-y-1 text-xs">
              <span>{row.label} (now {row.value})</span>
              <Input type="number" min={0} max={100} placeholder={String(row.value)} value={edits[row.key] ?? ""} onChange={(e) => setEdits({ ...edits, [row.key]: e.target.value })} />
            </label>
          ))}
        </div>
        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm">
          <SimulatedBadge>What-if</SimulatedBadge>
          <RiskBadge level={current.level} score={current.score} />
          <span aria-label="would become">→</span>
          <RiskBadge level={simulated.level} score={simulated.score} />
          {simulated.floors.length || simulated.override ? <span className="text-muted-foreground text-xs">A floor or override limits how far the score can move.</span> : null}
          {changed.size ? <Button variant="ghost" size="sm" onClick={() => setEdits({})}>Reset</Button> : null}
        </div>
      </div>
    </details>
  );
}
