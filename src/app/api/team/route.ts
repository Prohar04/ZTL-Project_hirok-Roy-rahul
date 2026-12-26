import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { staffSchema } from "@/lib/vendors/settings-schema";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("team.manage");
  await rateLimit(ctx.sys(), `staff:${ctx.userId}`, 30, 3600);
  const input = await parseJson(request, staffSchema);
  await must(
    ctx
      .sys()
      .from("staff")
      .insert({ ...input, workspace_id: ctx.workspace.id }),
  );
  return { message: "Staff record added. No invitation is sent: switch to them from the header." };
});
