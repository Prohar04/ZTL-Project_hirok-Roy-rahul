import type { Metadata } from "next";

import { ScreeningMatches } from "@/components/risk/screening-matches";
import { StatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { risk } from "@/lib/i18n/risk";
import { getContext } from "@/lib/tenancy/context";

import { EventList } from "./_components/event-list";
import { Simulator } from "./_components/simulator";

export const metadata: Metadata = { title: risk.monitoring.title };

export default async function MonitoringPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const header = <PageHeader title={risk.monitoring.title} description={risk.monitoring.description} />;
  if (ctx.role === "requester") return <div className="space-y-6">{header}<EmptyState title={risk.restricted} /></div>;

  const ws = ctx.workspace.id;
  const [events, vendors, matches, deliveries] = await Promise.all([
    must(ctx.db.from("monitoring_events").select("*, vendors(name)").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(50)),
    must(ctx.db.from("vendors").select("id, name").eq("workspace_id", ws).neq("status", "offboarded").order("name")),
    must(ctx.db.from("screening_matches").select("*, vendors(name)").eq("workspace_id", ws).order("status", { ascending: false }).order("created_at", { ascending: false }).limit(20)),
    must(ctx.db.from("webhook_events").select("*").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(20)),
  ]);
  const manage = can(ctx.role, "monitoring.manage");
  const webhooks = Boolean(process.env.WEBHOOK_SECRET && process.env.SUPABASE_SECRET_KEY);

  return (
    <div className="space-y-6">
      {header}
      {manage ? <Simulator vendors={vendors} /> : null}
      <Section title={risk.monitoring.events}>
        <EventList events={events} vendors={vendors} manage={manage} timezone={ctx.workspace.timezone} />
      </Section>
      <Section title={risk.panel.screening} description={risk.panel.screeningHint}>
        <ScreeningMatches matches={matches} role={ctx.role} />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={risk.monitoring.deliveries}>
          {deliveries.length ? (
            <ul className="space-y-2 text-xs">
              {deliveries.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={d.status} />
                  <span className="break-all">{d.provider} · {d.event_id}</span>
                  <span className="text-muted-foreground">{formatDate(d.created_at, ctx.workspace.timezone)}{d.error ? ` · ${d.error}` : ""}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={risk.monitoring.noDeliveries} />
          )}
        </Section>
        <Section title={risk.monitoring.webhook}>
          <p className="text-sm">{webhooks ? risk.monitoring.webhookOn : risk.monitoring.webhookOff}</p>
          <p className="text-muted-foreground mt-2 text-xs break-all">
            POST /api/webhooks/monitoring/{ws} with header x-vendoros-signature: sha256=&lt;HMAC of the raw body&gt;
          </p>
        </Section>
      </div>
    </div>
  );
}
