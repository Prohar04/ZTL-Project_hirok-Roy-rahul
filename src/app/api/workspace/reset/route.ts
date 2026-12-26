import { cookies } from "next/headers";

import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { rateLimit, requireContext, WORKSPACE_COOKIE } from "@/lib/tenancy/context";

/** Safe demo reset: the old workspaces are archived (audit history stays append-only) and later purged. */
export const POST = apiHandler(async () => {
  const ctx = await requireContext();
  await rateLimit(ctx.sys(), `reset:${ctx.userId}`, 5, 3600);
  await must(ctx.sys({ reason: "Demo reset" }).from("workspaces").update({ status: "archived" }).eq("owner_user_id", ctx.userId).eq("status", "active"));
  (await cookies()).delete(WORKSPACE_COOKIE);
  return { href: "/app", reload: true };
});
