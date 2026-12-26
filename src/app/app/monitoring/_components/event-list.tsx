import Link from "next/link";

import { ActionButton } from "@/components/shared/action-button";
import { ActionDialog } from "@/components/shared/action-dialog";
import { RiskBadge, SimulatedBadge, StatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/section";
import { formatDate } from "@/lib/domain/dates";
import { label } from "@/lib/i18n/en";
import { risk } from "@/lib/i18n/risk";
import type { Tables } from "@/types/database";

type Event = Tables<"monitoring_events"> & { vendors: { name: string } | null };

export function EventList({ events, vendors, manage, timezone }: { events: Event[]; vendors: { id: string; name: string }[]; manage: boolean; timezone: string }) {
  if (!events.length) return <EmptyState title={risk.monitoring.noEvents} />;
  return (
    <ul className="divide-y">
      {events.map((event) => {
        const url = `/api/monitoring/events/${event.id}`;
        const actions = Array.isArray(event.actions) ? event.actions.map(String) : [];
        const unsettled = event.match_status === "possible" || event.match_status === "unmatched";
        return (
          <li key={event.id} className="space-y-1 py-3 text-sm first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium">{event.title}</h3>
              <RiskBadge level={event.severity} />
              <StatusBadge status={event.status} />
              {event.simulated ? <SimulatedBadge /> : null}
            </div>
            <p className="text-muted-foreground text-xs">
              {label(event.type)} · {event.provider} · {event.provider_event_id} · {formatDate(event.created_at, timezone)}
            </p>
            <p className="text-xs">
              {event.vendor_id ? <Link className="font-medium underline" href={`/app/vendors/${event.vendor_id}`}>{event.vendors?.name}</Link> : "No vendor"}
              {" · "}Match {label(event.match_status).toLowerCase()}
              {event.match_confidence === null ? "" : ` (${Math.round(Number(event.match_confidence) * 100)}%)`}
              {event.match_reason ? `: ${event.match_reason}` : ""}
            </p>
            {event.detail ? <p className="text-muted-foreground">{event.detail}</p> : null}
            {actions.length ? <p className="text-xs">{actions.join(" · ")}</p> : null}
            {event.error ? <p role="alert" className="text-destructive text-xs">{event.error}</p> : null}
            {manage ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <ActionButton url={url} method="PATCH" body={{ action: "replay" }} variant="ghost">{event.status === "processed" ? "Replay delivery" : "Retry"}</ActionButton>
                {unsettled ? (
                  <>
                    <ActionDialog
                      trigger="Confirm vendor" title="Confirm which vendor this is" url={url} method="PATCH" values={{ action: "confirm" }} submitLabel="Confirm"
                      description="Confirming runs the normal reactions: rescore, tasks and reassessment."
                      fields={[{ name: "vendorId", label: "Vendor", type: "select", required: true, defaultValue: event.vendor_id, options: vendors.map((v) => ({ value: v.id, label: v.name })) }]}
                    />
                    <ActionButton url={url} method="PATCH" body={{ action: "dismiss" }} confirm="Dismiss this match? No score or record changes.">Not our vendor</ActionButton>
                  </>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
