import "server-only";

import { must } from "@/lib/db";
import { canReadSpend } from "@/lib/spend/access";
import type { Ctx } from "@/lib/tenancy/context";


/** Spend answers stay hidden from roles that cannot read spend. */
export function mayRead(ctx: Ctx, task: { input: unknown }) {
  return (task.input as { restricted?: string } | null)?.restricted !== "money" || canReadSpend(ctx.role);
}

export async function loadTask(ctx: Ctx, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await must(ctx.db.from("ai_tasks").select("*").eq("workspace_id", ctx.workspace.id).eq("id", id));
  const task = rows[0];
  if (!task || !mayRead(ctx, task)) return null;
  const actions = await must(ctx.db.from("ai_actions").select("*").eq("task_id", id).order("created_at"));
  return { task, actions };
}
