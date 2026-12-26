import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async () => {
  const ctx = await requireContext();
  await must(ctx.sys().from("notification_events").update({ read_at: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id).is("read_at", null)
    .or(`recipient_id.eq.${ctx.staff.id},recipient_role.eq.${ctx.role}`));
  return { ok: true };
});
