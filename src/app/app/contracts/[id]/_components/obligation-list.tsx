import { ActionDialog } from "@/components/shared/action-dialog";
import { StatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/section";
import { formatDate } from "@/lib/domain/dates";
import type { Tables } from "@/types/database";

type Props = { contractId: string; obligations: Tables<"obligations">[]; staff: { id: string; name: string }[]; manage: boolean };

export function ObligationList({ contractId, obligations, staff, manage }: Props) {
  if (!obligations.length) return <EmptyState title="No obligations recorded" />;
  return (
    <ul className="divide-y">
      {obligations.map((o) => (
        <li key={o.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium">{o.title}</p>
            <p className="text-muted-foreground text-xs">
              {o.party === "us" ? "Our obligation" : "Vendor obligation"} · owner {staff.find((s) => s.id === o.owner_id)?.name ?? "unassigned"} · due {formatDate(o.due_date)}
              {o.recurrence ? ` · ${o.recurrence}` : ""}{o.page ? ` · page ${o.page}` : ""}
            </p>
          </div>
          <StatusBadge status={o.status} />
          {manage ? (
            <ActionDialog
              trigger="Update" title={`Update obligation: ${o.title.slice(0, 40)}`} url={`/api/contracts/${contractId}`} method="PATCH" variant="ghost"
              values={{ action: "obligation", obligationId: o.id }}
              fields={[
                { name: "status", label: "Status", type: "select", options: ["open", "done", "waived"], defaultValue: o.status },
                { name: "ownerId", label: "Owner", type: "select", options: staff.map((s) => ({ value: s.id, label: s.name })), defaultValue: o.owner_id },
                { name: "dueDate", label: "Due date", type: "date", defaultValue: o.due_date },
              ]}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
