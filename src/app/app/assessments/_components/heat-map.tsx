import Link from "next/link";

import { label } from "@/lib/i18n/en";

const tiers = ["critical", "high", "medium", "low"];
const levels = ["low", "medium", "high", "critical"];
const tint: Record<string, string> = { low: "bg-risk-low/15", medium: "bg-risk-medium/20", high: "bg-risk-high/25", critical: "bg-risk-critical/30" };

export function HeatMap({ vendors }: { vendors: { tier: string | null; level: string | null }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-96 border-separate border-spacing-1 text-sm">
        <caption className="sr-only">Number of vendors by tier and risk level</caption>
        <thead>
          <tr>
            <th scope="col" className="text-muted-foreground text-left text-xs font-normal">Tier \ Risk</th>
            {levels.map((level) => <th key={level} scope="col" className="text-muted-foreground text-xs font-normal">{label(level)}</th>)}
          </tr>
        </thead>
        <tbody>
          {tiers.map((tier) => (
            <tr key={tier}>
              <th scope="row" className="text-left font-medium">{label(tier)}</th>
              {levels.map((level) => {
                const count = vendors.filter((v) => v.tier === tier && v.level === level).length;
                return (
                  <td key={level} className={`rounded-md text-center tabular-nums ${count ? tint[level] : "bg-muted/40"}`}>
                    {count ? (
                      <Link className="block py-2 font-medium" href={`/app/assessments?tier=${tier}&level=${level}#portfolio`} aria-label={`${count} ${tier} tier vendors at ${level} risk`}>{count}</Link>
                    ) : (
                      <span className="text-muted-foreground block py-2">0</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
