import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { must } from "@/lib/db";
import { daysBetween, formatDate, today } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import { getContext } from "@/lib/tenancy/context";

const t = vendorsText.onboarding;
export const metadata: Metadata = { title: t.title };

const stages = [
  "requested",
  "screening",
  "collecting_information",
  "in_assessment",
  "pending_approval",
  "approved",
  "approved_with_conditions",
];

export default async function OnboardingPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const vendors = await must(
    ctx.db
      .from("vendor_overview")
      .select("id, name, status, tier, owner_name, stage_entered_at, stage_due_date, blockers")
      .eq("workspace_id", ctx.workspace.id)
      .in("status", stages)
      .order("stage_entered_at"),
  );
  const now = today(ctx.workspace.timezone);

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.description} />
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const cards = vendors.filter((v) => v.status === stage);
          return (
            <section
              key={stage}
              aria-labelledby={`stage-${stage}`}
              className="min-w-0 space-y-2 rounded-xl bg-muted/40 p-3"
            >
              <h2
                id={`stage-${stage}`}
                className="flex items-center justify-between text-sm font-medium"
              >
                {label(stage)}{" "}
                <span className="text-muted-foreground tabular-nums">{cards.length}</span>
              </h2>
              {cards.length ? (
                <ul className="space-y-2">
                  {cards.map((v) => (
                    <li key={v.id} className="space-y-1 rounded-lg border bg-card p-3 text-sm">
                      <Link
                        href={`/app/vendors/${v.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {v.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {v.tier ? `${label(v.tier)} tier · ` : ""}
                        {v.owner_name ?? t.noOwner} ·{" "}
                        {daysBetween(v.stage_entered_at!.slice(0, 10), now)} {t.days}
                      </p>
                      {v.stage_due_date ? (
                        <p className="flex items-center gap-2 text-xs">
                          Due {formatDate(v.stage_due_date)}
                          {v.stage_due_date < now ? (
                            <Badge variant="destructive">{t.overdue}</Badge>
                          ) : null}
                        </p>
                      ) : null}
                      {v.blockers && ctx.role !== "requester" ? (
                        <p className="text-xs text-destructive">Blocked: {v.blockers}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">{t.empty}</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
