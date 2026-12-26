import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { departmentSchema } from "@/lib/vendors/settings-schema";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("workspace.configure");
  await rateLimit(ctx.sys(), `department:${ctx.userId}`, 30, 3600);
  const input = await parseJson(request, departmentSchema);
  await must(
    ctx
      .sys()
      .from("departments")
      .insert({ ...input, workspace_id: ctx.workspace.id }),
  );
  return { message: "Department added" };
});

export const DELETE = apiHandler(async (request: Request) => {
  const ctx = await requireContext("workspace.configure");
  const id = z.guid().parse(new URL(request.url).searchParams.get("id"));
  const db = ctx.sys();
  const [staff, vendors] = await Promise.all([
    must(
      db
        .from("staff")
        .select("id")
        .eq("workspace_id", ctx.workspace.id)
        .eq("department_id", id)
        .limit(1),
    ),
    must(
      db
        .from("vendors")
        .select("id")
        .eq("workspace_id", ctx.workspace.id)
        .eq("department_id", id)
        .limit(1),
    ),
  ]);
  if (staff.length || vendors.length)
    throw new ApiError(409, "in_use", "Move its staff and vendors to another department first.");
  await must(
    db
      .from("departments")
      .delete()
      .eq("id", id)
      .eq("workspace_id", ctx.workspace.id)
      .select("id")
      .single(),
  );
  return { message: "Department removed" };
});
