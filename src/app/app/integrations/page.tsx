import type { Metadata } from "next";

import { ActionButton } from "@/components/shared/action-button";
import { SimulatedBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Facts, Section } from "@/components/shared/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { adapterKeys, adapters } from "@/lib/adapters";
import { aiConfig } from "@/lib/ai/model";
import { can } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { formatDate } from "@/lib/domain/dates";
import { ai } from "@/lib/i18n/ai";
import { getContext } from "@/lib/tenancy/context";

export const metadata: Metadata = { title: ai.integrations.title };

export default async function IntegrationsPage() {
  const ctx = await getContext();
  if (!ctx) return null;
  const [accounts, lastCall] = await Promise.all([
    must(ctx.db.from("integration_accounts").select("*").eq("workspace_id", ctx.workspace.id)),
    must(ctx.db.from("ai_tasks").select("created_at, model").eq("workspace_id", ctx.workspace.id).eq("provider", "model").order("created_at", { ascending: false }).limit(1)),
  ]);
  const config = aiConfig();
  const manage = can(ctx.role, "integration.manage");

  return (
    <div className="space-y-6">
      <PageHeader title={ai.integrations.title} description={ai.integrations.description} />
      <Alert><AlertDescription>{ai.integrations.simulated}</AlertDescription></Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        {adapterKeys.map((key) => {
          const adapter = adapters[key];
          const account = accounts.find((a) => a.adapter === key);
          const disconnected = account?.mode === "disconnected";
          // "Connected" is only claimed after a model call has actually succeeded.
          const status =
            disconnected ? "Disconnected"
            : key !== "ai" ? "Awaiting credentials"
            : !config ? (process.env.AI_DISABLED === "1" ? "Disabled by operator" : "Awaiting credentials")
            : lastCall[0] ? "Connected" : "Configured, not yet verified";
          return (
            <Section key={key} title={adapter.name} description={adapter.operations}>
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  <Badge variant={status === "Connected" ? "default" : "secondary"}>{status}</Badge>
                  {key !== "ai" && !disconnected ? <SimulatedBadge>Simulator running</SimulatedBadge> : null}
                  {key === "ai" && !config ? <SimulatedBadge>Rule-based fallback</SimulatedBadge> : null}
                </div>
                <p>{adapter.permission}</p>
                <Facts
                  items={[
                    ["Set by the operator", <code key="env" className="text-xs break-all">{adapter.env.join(", ")}</code>],
                    ...(key === "ai"
                      ? ([["Model", config?.modelId ?? "None"], ["Last successful call", lastCall[0] ? formatDate(lastCall[0].created_at, ctx.workspace.timezone) : "None"]] as [string, string][])
                      : []),
                    ["Last health check", account?.last_health_at ? formatDate(account.last_health_at, ctx.workspace.timezone) : "Never"],
                    ["Last error", account?.last_error],
                  ]}
                />
                {manage ? (
                  <div className="flex flex-wrap gap-2">
                    <ActionButton url="/api/integrations" body={{ adapter: key, action: "health" }}>Check health</ActionButton>
                    {key === "ai" ? null : disconnected ? (
                      <ActionButton url="/api/integrations" body={{ adapter: key, action: "connect" }}>Reconnect simulator</ActionButton>
                    ) : (
                      <ActionButton url="/api/integrations" body={{ adapter: key, action: "disconnect" }} confirm={`Disconnect ${adapter.name}? Features that use it stop until it is reconnected.`}>Disconnect</ActionButton>
                    )}
                  </div>
                ) : null}
                {key === "ai" ? <p className="text-muted-foreground text-xs">To stop AI use in this workspace, use Pause all AI in the Autonomy Center.</p> : null}
              </div>
            </Section>
          );
        })}
      </div>
    </div>
  );
}
