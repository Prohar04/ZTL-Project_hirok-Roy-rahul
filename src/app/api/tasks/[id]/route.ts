import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";
import type { TablesUpdate } from "@/types/database";

const schema = z.object({
  status: z.enum(["open", "done", "cancelled"]).optional(),
  assignee_id: z.guid().nullable().optional(),
  due_date: z.iso.date().nullable().optional(),
});

export const PATCH = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("task.manage");
    const id = z.guid().parse((await params).id);
    const input = await parseJson(request, schema);
    // Read as the acting role first: RLS decides which tasks this person may touch.
    await must(
      ctx.db.from("tasks").select("id").eq("id", id).eq("workspace_id", ctx.workspace.id).single(),
    );
    if (ctx.role === "requester") delete input.assignee_id;
    const change = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined && value !== null),
    ) as TablesUpdate<"tasks">;
    await must(
      ctx
        .sys()
        .from("tasks")
        .update(change)
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .select("id")
        .single(),
    );
    return { message: "Task updated" };
  },
);
