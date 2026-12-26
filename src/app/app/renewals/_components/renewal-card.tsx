import Link from "next/link";

import { StatusBadge } from "@/components/shared/badges";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/domain/dates";

export type RenewalItem = {
  id: string; title: string; vendor: string; notice_deadline: string; end_date: string; days: number;
  auto_renewal: boolean; dates_verified: boolean; stage: string; decision: string | null;
};

export function RenewalFlags({ item }: { item: RenewalItem }) {
  const open = item.stage !== "decided";
  return (
    <span className="flex flex-wrap gap-1">
      {open && item.days < 0 ? <Badge variant="destructive">{item.auto_renewal ? "Deadline missed: will auto-renew" : "Notice deadline missed"}</Badge> : null}
      {open && item.days >= 0 && item.auto_renewal ? <Badge variant={item.days <= 30 ? "destructive" : "secondary"}>Auto-renews</Badge> : null}
      {item.dates_verified ? null : <Badge variant="outline" className="border-dashed">Dates unverified</Badge>}
    </span>
  );
}

export function RenewalCard({ item }: { item: RenewalItem }) {
  return (
    <li className="space-y-1.5 rounded-lg border p-3 text-sm">
      <Link href={`/app/renewals/${item.id}`} className="font-medium underline-offset-4 hover:underline">{item.title}</Link>
      <p className="text-muted-foreground text-xs">{item.vendor}</p>
      <p className="text-xs">
        Notice by {formatDate(item.notice_deadline)}
        {item.days >= 0 ? ` (${item.days} days)` : ""} · ends {formatDate(item.end_date)}
      </p>
      <RenewalFlags item={item} />
      {item.decision ? <p className="flex items-center gap-1 text-xs">{item.stage === "decided" ? "Decision:" : "Proposed:"} <StatusBadge status={item.decision} /></p> : null}
    </li>
  );
}
