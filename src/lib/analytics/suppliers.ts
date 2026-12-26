import type { Range } from "./spend";

export type Review = { vendor_id: string; period: string; quality: number; delivery: number; support: number };
export type Sla = { vendor_id: string; period: string; breached: boolean };
export type Incident = { vendor_id: string; occurred_on: string; status: string };

const average = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);

/** One row per vendor. Null means nothing was measured in the period, which is not the same as zero. */
export function scorecards(vendorIds: string[], reviews: Review[], slas: Sla[], incidents: Incident[], { from, to }: Range) {
  const within = (date: string) => date >= from && date <= to;
  return vendorIds.map((vendorId) => {
    const mine = reviews.filter((r) => r.vendor_id === vendorId && within(r.period));
    const measured = slas.filter((s) => s.vendor_id === vendorId && within(s.period));
    const events = incidents.filter((i) => i.vendor_id === vendorId);
    const breaches = measured.filter((s) => s.breached).length;
    return {
      vendorId,
      reviews: mine.length,
      quality: average(mine.map((r) => r.quality)),
      delivery: average(mine.map((r) => r.delivery)),
      support: average(mine.map((r) => r.support)),
      slaMet: measured.length ? Math.round(((measured.length - breaches) / measured.length) * 100) : null,
      slaBreaches: breaches,
      incidents: events.filter((i) => within(i.occurred_on)).length,
      openIncidents: events.filter((i) => i.status === "open").length,
    };
  });
}
