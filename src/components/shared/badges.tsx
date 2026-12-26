import { AlertOctagon, AlertTriangle, CircleCheck, CircleHelp, CircleMinus, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { label } from "@/lib/i18n/en";

const risk = {
  low: { icon: CircleCheck, className: "text-risk-low border-risk-low/40" },
  medium: { icon: CircleMinus, className: "text-risk-medium border-risk-medium/40" },
  high: { icon: AlertTriangle, className: "text-risk-high border-risk-high/40" },
  critical: { icon: AlertOctagon, className: "text-risk-critical border-risk-critical/50 font-semibold" },
} as const;

/** Risk level as icon and text, never colour alone. */
export function RiskBadge({ level, score }: { level: string | null | undefined; score?: number | null }) {
  const style = risk[level as keyof typeof risk];
  const Icon = style?.icon ?? CircleHelp;
  return (
    <Badge variant="outline" className={style?.className ?? "text-muted-foreground"}>
      <Icon aria-hidden />
      {level ? label(level) : "Unknown"}
      {score === null || score === undefined ? null : <span className="tabular-nums">· {score}</span>}
    </Badge>
  );
}

const good = ["approved", "active", "valid", "accepted", "done", "completed", "confirmed", "matched", "executed", "renew", "preferred", "processed", "clean", "succeeded", "ready"];
const bad = ["rejected", "expired", "suspended", "failed", "unacceptable", "missing", "flagged", "blocked", "error", "critical", "terminated", "needs_ocr"];

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const tone = !status ? "outline" : bad.includes(status) ? "destructive" : good.includes(status) ? "default" : "secondary";
  return <Badge variant={tone}>{label(status)}</Badge>;
}

/** Marks output a model or rules engine produced, so it is never mistaken for a person's decision. */
export function AiBadge({ provider, children }: { provider?: string | null; children?: string }) {
  return (
    <Badge variant="outline" className="gap-1">
      <Sparkles aria-hidden />
      {children ?? (provider === "model" ? "AI" : provider === "rules" ? "Rule-based (no model)" : "AI")}
    </Badge>
  );
}

export function SimulatedBadge({ children = "Simulation" }: { children?: string }) {
  return <Badge variant="outline" className="border-dashed">{children}</Badge>;
}
