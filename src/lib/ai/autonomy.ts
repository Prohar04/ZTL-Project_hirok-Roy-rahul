/** Autonomy levels and how the most specific policy decides what the AI may do. Pure, so it is unit tested. */
export const actionCategories = [
  "classification",
  "extraction",
  "reminder",
  "report",
  "task",
  "scoring",
  "triage",
] as const;
export type ActionCategory = (typeof actionCategories)[number];
export const agents = ["intake", "assessment", "contract", "monitoring", "analytics"] as const;
export type Agent = (typeof agents)[number];
export const tiers = ["critical", "high", "medium", "low"] as const;

export type Policy = {
  agent: string;
  vendor_tier: string;
  action_category: string;
  level: number;
  confidence_threshold: number;
};
export type Outcome = "observe" | "recommend" | "approval" | "execute";

/** With no matching policy the AI must ask. */
export const DEFAULT_POLICY = { level: 3, confidence_threshold: 0.7 } as const;

/**
 * Picks the most specific policy: agent and tier, then agent, then tier, then the workspace default.
 * `tier` is undefined for actions about no vendor; a vendor without a tier counts as critical.
 */
export function resolvePolicy(
  policies: Policy[],
  wanted: { agent: Agent; category: ActionCategory; tier?: string | null },
) {
  const tier = wanted.tier === undefined ? undefined : (wanted.tier ?? "critical");
  const specificity = (p: Policy) =>
    (p.agent === "any" ? 0 : 2) + (p.vendor_tier === "any" ? 0 : 1);
  const [best] = policies
    .filter(
      (p) =>
        p.action_category === wanted.category &&
        (p.agent === "any" || p.agent === wanted.agent) &&
        (p.vendor_tier === "any" || p.vendor_tier === tier),
    )
    .sort((a, b) => specificity(b) - specificity(a));
  return best
    ? { level: best.level, confidence_threshold: Number(best.confidence_threshold) }
    : DEFAULT_POLICY;
}

export function outcomeFor(
  policy: { level: number; confidence_threshold: number },
  confidence: number,
): Outcome {
  if (policy.level <= 1) return "observe";
  if (policy.level === 2) return "recommend";
  if (policy.level >= 4 && confidence >= policy.confidence_threshold) return "execute";
  return "approval";
}

/** Never offered as tools, at any level. Shown in the Autonomy Center. */
export const alwaysHuman = [
  "Approving, rejecting or suspending a vendor",
  "Accepting a risk",
  "Confirming or dismissing a sanctions match",
  "Overriding a risk score",
  "Signing, sending, renewing or terminating a contract",
  "Approving spend or making payments",
  "External messages outside approved templates",
] as const;
