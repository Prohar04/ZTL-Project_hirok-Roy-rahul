import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";
import { staffSchema } from "@/lib/vendors/settings-schema";

const schema = staffSchema.extend({ active: z.boolean() });

export const PATCH = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("team.manage");
    const id = z.guid().parse((await params).id);
    const input = await parseJson(request, schema);
    const db = ctx.sys();
    const person = await must(
      db
        .from("staff")
        .select("role, active")
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .single(),
    );

    if (id === ctx.staff.id && !input.active)
      throw new ApiError(400, "self", "You cannot deactivate the person you are acting as.");
    if (person.role === "owner" && person.active && (input.role !== "owner" || !input.active)) {
      const owners = await must(
        db
          .from("staff")
          .select("id")
          .eq("workspace_id", ctx.workspace.id)
          .eq("role", "owner")
          .eq("active", true)
          .neq("id", id),
      );
      if (!owners.length)
        throw new ApiError(400, "last_owner", "The workspace needs at least one active owner.");
    }
    await must(
      db
        .from("staff")
        .update(input)
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .select("id")
        .single(),
    );
    return { message: "Saved" };
  },
);
