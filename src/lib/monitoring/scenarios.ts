export const eventTypes = ["breach", "rating_change", "certificate_expiry", "sanctions_hit", "adverse_media", "financial_downgrade", "ownership_change", "sla_breach"] as const;
export type EventType = (typeof eventTypes)[number];

/** Preloaded, editable simulator scenarios. Everything here is invented. */
export const scenarios = [
  { id: "breach", label: "Breach disclosure", type: "breach", severity: "critical", title: "Vendor discloses unauthorised access to customer data", detail: "The vendor reports that an attacker accessed a production database holding customer records. Containment is under way." },
  { id: "soc2", label: "Expired SOC 2", type: "certificate_expiry", severity: "high", title: "SOC 2 Type II report has expired", detail: "The most recent SOC 2 report no longer covers the current period and no bridge letter is on file." },
  { id: "sanctions", label: "Possible sanctions match", type: "sanctions_hit", severity: "high", title: "Name resembles an entry on a sanctions list", detail: "Simulated screening returned a partial name match. A person must compare identifiers before any conclusion." },
  { id: "financial", label: "Financial downgrade", type: "financial_downgrade", severity: "high", title: "Credit outlook downgraded", detail: "A simulated ratings feed lowered the vendor's financial outlook, citing falling cash reserves." },
  { id: "sla", label: "Repeated SLA miss", type: "sla_breach", severity: "high", title: "Uptime commitment missed for a third month", detail: "Monthly availability was below the contracted level for the third consecutive period." },
] as const satisfies readonly { id: string; label: string; type: EventType; severity: string; title: string; detail: string }[];
