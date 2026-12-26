import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/badges";
import { label } from "@/lib/i18n/en";
import type { Tables } from "@/types/database";

type Input = { title?: string; confidence?: number };
type Output = { message?: string; attempts?: number; undoneAt?: string };

/** What the assistant actually did, read from the action log, with the decisions still open. */
export function ActionList({ actions }: { actions: Tables<"ai_actions">[] }) {
  return (
    <ul className="divide-y">
      {actions.map((action) => {
        const input = action.input as Input;
        const output = (action.output ?? {}) as Output;
        const url = `/api/ai/actions/${action.id}`;
        const title = input.title ?? label(action.tool);
        return (
          <li key={action.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                <StatusBadge status={output.undoneAt ? "undone" : action.status} />
                {title}
              </p>
              <p className="text-muted-foreground text-xs">
                {output.message} Level {action.level}
                {input.confidence === undefined ? "" : `, confidence ${Math.round(input.confidence * 100)}%`}
              </p>
            </div>
            <div className="flex gap-2">
              {action.status === "pending_approval" ? (
                <>
                  <ActionButton url={url} body={{ decision: "approve" }} variant="default">Approve</ActionButton>
                  <ActionButton url={url} body={{ decision: "reject" }}>Reject</ActionButton>
                </>
              ) : null}
              {action.status === "failed" && (output.attempts ?? 0) < 3 ? <ActionButton url={url} body={{ decision: "retry" }}>Retry</ActionButton> : null}
              {action.tool === "create_task" && action.status === "executed" && !output.undoneAt ? (
                <ActionButton url={url} body={{ decision: "undo" }} confirm="Cancel the task the assistant created?">Undo</ActionButton>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
