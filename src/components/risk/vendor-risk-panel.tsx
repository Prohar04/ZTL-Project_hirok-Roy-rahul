import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { EmptyState, Section } from "@/components/shared/section";
import { getMatches } from "@/lib/adapters/screening";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate, today } from "@/lib/domain/dates";
import type { BreakdownRow } from "@/lib/domain/scoring";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import { scoreChanges } from "@/lib/risk/pure";
import { getContext } from "@/lib/tenancy/context";

import { FactorSection } from "./factor-section";
import { FindingsList } from "./findings-list";
import { ScreeningMatches } from "./screening-matches";
import { StartAssessment } from "./start-assessment";

/** Shown on the vendor page. Owned by the risk module. */
export async function VendorRiskPanel({ vendorId }: { vendorId: string }) {
  const ctx = await getContext();
  if (!ctx) return null;
  if (ctx.role === "requester") return <EmptyState title={risk.panel.score} description={risk.restricted} />;

  const { db, role } = ctx;
  const asOf = today(ctx.workspace.timezone);
  const [scores, models, values, findings, matches, overrides, people, assessments] = await Promise.all([
    must(db.from("risk_scores").select("*").eq("vendor_id", vendorId).order("computed_at", { ascending: false }).limit(11)),
    must(db.from("risk_models").select("name, version, factors:risk_model_factors(key, label, domain, weight, unknown_value)").eq("workspace_id", ctx.workspace.id).eq("active", true).limit(1)),
    must(db.from("risk_factor_values").select("*").eq("vendor_id", vendorId).in("status", ["accepted", "proposed"]).order("observed_at", { ascending: false })),
    must(db.from("findings").select("*, remediation_actions(*), risk_exceptions(*)").eq("vendor_id", vendorId).order("created_at", { ascending: false })),
    getMatches(db, vendorId),
    must(db.from("score_overrides").select("*").eq("vendor_id", vendorId).order("created_at", { ascending: false })),
    must(db.from("staff").select("id, name, role").eq("workspace_id", ctx.workspace.id).eq("active", true).order("name")),
    must(db.from("assessments").select("id, title, status, decision, due_date").eq("vendor_id", vendorId).order("created_at", { ascending: false })),
  ]);

  const latest = scores[0];
  const model = models[0];
  const override = overrides.find((o) => o.status === "approved" && o.expires_at >= asOf) ?? null;
  const pending = overrides.find((o) => o.status === "requested");
  const conditions = {
    confirmedSanctions: matches.some((m) => m.status === "confirmed"),
    openCriticalFinding: findings.some((f) => f.severity === "critical" && (f.status === "open" || f.status === "remediation")),
    override: override ? { score: override.score, reason: override.reason } : null,
  };

  return (
    <div className="space-y-6">
      <Section
        title={risk.panel.score}
        description={model ? `${model.name}, version ${model.version}. Higher means riskier.` : undefined}
        action={
          <>
            {can(role, "assessment.manage") ? <ActionButton url="/api/scores/rescore" body={{ vendorId }}>{latest ? "Recalculate" : "Calculate score"}</ActionButton> : null}
            {can(role, "score.override") && latest ? (
              <ActionDialog
                trigger="Request override" title="Request a score override" url="/api/scores/override" values={{ vendorId }}
                description="Someone else must approve it. Sanctions and critical-finding floors still apply."
                fields={[
                  { name: "score", label: "Proposed score (0-100)", type: "number", required: true },
                  { name: "reason", label: "Reason", type: "textarea", required: true },
                  { name: "expiresAt", label: "Expires", type: "date", required: true },
                ]}
              />
            ) : null}
          </>
        }
      >
        {latest ? (
          <div className="space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-3">
              <span className="font-heading text-5xl tabular-nums">{latest.score}</span>
              <RiskBadge level={latest.level} />
              {latest.previous_score === null || latest.previous_score === latest.score ? null : (
                <span className="text-muted-foreground">{latest.score > latest.previous_score ? "up" : "down"} from {latest.previous_score}</span>
              )}
            </p>
            <p className="text-muted-foreground">{latest.reason} · {formatDate(latest.computed_at, ctx.workspace.timezone)}</p>
            {conditions.confirmedSanctions ? <p className="text-risk-critical">Floor of 90: confirmed sanctions match.</p> : null}
            {conditions.openCriticalFinding ? <p className="text-risk-critical">Floor of 75: open critical finding.</p> : null}
            {override ? <p>Override to {override.score} until {formatDate(override.expires_at)}: {override.reason}</p> : null}
            {pending ? <p>Override to {pending.score} is waiting for approval in <Link className="underline" href="/app/tasks">My Tasks</Link>.</p> : null}
          </div>
        ) : (
          <EmptyState title={risk.panel.noScore} />
        )}
      </Section>

      {model ? <FactorSection vendorId={vendorId} factors={model.factors} values={values} conditions={conditions} asOf={asOf} role={role} /> : null}

      {scores.length ? (
        <Section title={risk.panel.history}>
          <ol className="divide-y text-sm">
            {scores.slice(0, 10).map((entry, index) => {
              const older = scores[index + 1];
              const changes = older ? scoreChanges(older.breakdown as unknown as BreakdownRow[], entry.breakdown as unknown as BreakdownRow[]) : [];
              return (
                <li key={entry.id} className="space-y-1 py-2 first:pt-0 last:pb-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={entry.level} score={entry.score} />
                    <span>{entry.reason}</span>
                    <span className="text-muted-foreground text-xs">{formatDate(entry.computed_at, ctx.workspace.timezone)} · model v{entry.model_version}</span>
                  </p>
                  {changes.length ? <p className="text-muted-foreground text-xs">{changes.join("; ")}</p> : null}
                </li>
              );
            })}
          </ol>
        </Section>
      ) : null}

      <Section title={risk.panel.findings}>
        <FindingsList findings={findings} people={people} role={role} staffId={ctx.staff.id} />
      </Section>

      <Section
        title={risk.panel.screening}
        description={risk.panel.screeningHint}
        action={can(role, "screening.decide") ? <ActionButton url="/api/screening" body={{ vendorId }}>Run screening</ActionButton> : null}
      >
        <ScreeningMatches matches={matches} role={role} />
      </Section>

      <Section title={risk.panel.assessments} action={can(role, "assessment.manage") ? <StartAssessment vendorId={vendorId} /> : null}>
        {assessments.length ? (
          <ul className="space-y-2 text-sm">
            {assessments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2">
                <Link className="underline-offset-4 hover:underline" href={`/app/assessments/${a.id}`}>{a.title}</Link>
                <StatusBadge status={a.status} />
                <span className="text-muted-foreground text-xs">{a.decision ? label(a.decision) : `due ${formatDate(a.due_date)}`}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={risk.assessments.noAssessments} />
        )}
      </Section>
    </div>
  );
}
