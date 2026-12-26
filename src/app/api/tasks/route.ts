import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rateLimit, requireContext } from "@/lib/tenancy/context";

const schema = z.object({
  title: z.string().trim().min(3, "Give the task a title").max(200),
  description: z.string().trim().max(2000).nullable().default(null),
  vendor_id: z.guid().nullable().default(null),
  assignee_id: z.guid().nullable().default(null),
  priority: z.enum(["low", "medium", "high", "critical"]).nullable().default(null),
  due_date: z.iso.date().nullable().default(null),
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("task.manage");
  await rateLimit(ctx.sys(), `task:${ctx.userId}`, 100, 3600);
  const input = await parseJson(request, schema);
  // Requesters may only make tasks for themselves.
  const assignee = ctx.role === "requester" ? ctx.staff.id : (input.assignee_id ?? ctx.staff.id);
  await must(
    ctx
      .sys()
      .from("tasks")
      .insert({
        ...input,
        assignee_id: assignee,
        priority: input.priority ?? "medium",
        workspace_id: ctx.workspace.id,
      }),
  );
  return { message: "Task created" };
});
