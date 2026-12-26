"use client";

import {
  CircleAlertIcon,
  CircleCheckIcon,
  OctagonAlertIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useState } from "react";

import { exampleScore, scenarios, type ScenarioKey } from "@/lib/content/example-score";
import { cn } from "@/lib/utils";

const levels = {
  low: { icon: CircleCheckIcon, className: "text-risk-low", label: "Low risk" },
  medium: { icon: CircleAlertIcon, className: "text-risk-medium", label: "Medium risk" },
  high: { icon: TriangleAlertIcon, className: "text-risk-high", label: "High risk" },
  critical: { icon: OctagonAlertIcon, className: "text-risk-critical", label: "Critical risk" },
};

/** A working risk file: the same formula the product uses, with switches for what can change. */
export function ScoreLedger() {
  const [active, setActive] = useState<ScenarioKey[]>([]);
  const result = exampleScore(active);
  const level = levels[result.level];
  const Icon = level.icon;

  return (
    <figure className="rounded-sm border border-t-4 border-t-primary bg-card p-4 sm:p-6">
      <figcaption className="flex items-end justify-between gap-4">
        <div>
          <p className="font-heading text-xl">Brightloom Payroll</p>
          <p className="text-sm text-muted-foreground">
            A fictitious vendor. Change what is known about it.
          </p>
        </div>
        <p role="status" className={cn("text-right", level.className)}>
          <span className="block font-heading text-6xl leading-none tabular-nums">
            {result.score}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium">
            <Icon aria-hidden className="size-4" />
            {level.label}
          </span>
        </p>
      </figcaption>

      <table className="mt-4 w-full text-sm tabular-nums">
        <caption className="sr-only">How each factor contributes to the score</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th scope="col" className="py-1 font-normal">
              Factor
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              Risk
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              Weight
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              Points
            </th>
          </tr>
        </thead>
        <tbody>
          {result.breakdown.map((row) => (
            <tr key={row.key} className="border-b border-dotted">
              <th scope="row" className="py-1 text-left font-normal">
                {row.label}
                {row.status !== "known" && (
                  <span className="ml-1.5 text-risk-high">({row.status})</span>
                )}
              </th>
              <td className="py-1 text-right">{row.value}</td>
              <td className="py-1 text-right text-muted-foreground">{row.weight}</td>
              <td className="py-1 text-right">{row.contribution.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-2 text-sm">
        Weighted average {result.weighted}.
        {result.floors.length > 0 &&
          ` Raised to at least ${Math.max(...result.floors.map((f) => f.score))}: ${result.floors.map((f) => f.reason.toLowerCase()).join(", ")}.`}
      </p>

      <fieldset className="mt-4 space-y-2 text-sm">
        <legend className="sr-only">What changed</legend>
        {scenarios.map((scenario) => (
          <label key={scenario.key} className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={active.includes(scenario.key)}
              onChange={(event) =>
                setActive(
                  event.target.checked
                    ? [...active, scenario.key]
                    : active.filter((k) => k !== scenario.key),
                )
              }
            />
            {scenario.label}
          </label>
        ))}
      </fieldset>
    </figure>
  );
}
