import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { can, type Role } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";
import { notify } from "@/lib/workflow/events";

const schema = z.object({
  staff_id: z.guid(),
  reason: z.string().trim().min(3, "Give a short reason").max(500),
});

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("approval.decide");
    const id = z.guid().parse((await params).id);
    const { staff_id, reason } = await parseJson(request, schema);
    const db = ctx.sys({ reason });
    const step = await must(
      db
        .from("approval_steps")
        .select(
          "id, role, status, delegated_to, request:approval_requests!inner(title, requested_by)",
        )
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .single(),
    );
    const mine = step.delegated_to ? step.delegated_to === ctx.staff.id : step.role === ctx.role;
    if (step.status !== "pending" || !mine)
      throw new ApiError(
        403,
        "not_yours",
        "Only the person this step is waiting for can delegate it.",
      );

    const delegate = await must(
      db
        .from("staff")
        .select("id, role, active")
        .eq("id", staff_id)
        .eq("workspace_id", ctx.workspace.id)
        .single(),
    );
    if (!delegate.active || !can(delegate.role as Role, "approval.decide"))
      throw new ApiError(400, "not_eligible", "That person cannot decide approvals.");
    if (delegate.id === step.request.requested_by)
      throw new ApiError(
        400,
        "segregation_of_duties",
        "The person who raised the request cannot decide it.",
      );

    await must(
      db
        .from("approval_steps")
        .update({ delegated_to: delegate.id })
        .eq("id", id)
        .eq("status", "pending")
        .select("id")
        .single(),
    );
    await notify(ctx, {
      title: `Approval delegated to you: ${step.request.title}`,
      staffId: delegate.id,
      link: "/app/tasks",
      dedupeKey: `delegate:${id}:${delegate.id}`,
    });
    return { message: "Delegated" };
  },
);
