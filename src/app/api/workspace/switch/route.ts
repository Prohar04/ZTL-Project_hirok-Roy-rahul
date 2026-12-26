import { cookies } from "next/headers";
import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext, WORKSPACE_COOKIE } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const { workspaceId } = await parseJson(request, z.object({ workspaceId: z.uuid() }));
  // RLS returns only the caller's own workspaces, so a foreign id is "not found".
  await must(ctx.db.from("workspaces").select("id").eq("id", workspaceId).eq("status", "active").single());
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 31_536_000 });
  return { href: "/app", reload: true };
});
