import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

/** Acts as another staff record. The server stores the choice and enforces that role's permissions. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const { staffId } = await parseJson(request, z.object({ staffId: z.uuid() }));
  const staff = await must(ctx.sys().from("staff").select("id, name, role").eq("id", staffId).eq("workspace_id", ctx.workspace.id).eq("active", true).single());
  await must(ctx.sys().from("workspace_members").update({ active_staff_id: staff.id }).eq("workspace_id", ctx.workspace.id).eq("user_id", ctx.userId));
  return { staff };
});
