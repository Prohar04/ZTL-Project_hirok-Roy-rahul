import "server-only";

import { cookies, headers } from "next/headers";
import { cache } from "react";

import { ApiError } from "@/lib/api/error";
import { can, type Permission, type Role } from "@/lib/auth/permissions";
import { must } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { clientFor, type Db } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export const WORKSPACE_COOKIE = "vos_ws";

type SystemOptions = { actor?: "human" | "ai" | "system"; reason?: string };

export type Ctx = {
  /** Reads as the acting staff member: RLS hides what their role may not see. Use for anything shown. */
  db: Db;
  /** Server business operations: sees the whole workspace. Use for writes and business logic, after authorising. */
  sys: (options?: SystemOptions) => Db;
  userId: string;
  workspace: Tables<"workspaces">;
  staff: Tables<"staff">;
  role: Role;
};

export const getContext = cache(async (): Promise<Ctx | null> => {
  if (!isSupabaseConfigured()) return null;
  const cookieStore = await cookies();
  const base = clientFor(cookieStore);
  const { data } = await base.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return null;

  // A database error must surface as an error, not look like a visitor without a workspace.
  const workspaces = await must(base.from("workspaces").select("*").eq("status", "active").order("kind", { ascending: false }));
  const wanted = cookieStore.get(WORKSPACE_COOKIE)?.value;
  const workspace = workspaces.find((w) => w.id === wanted) ?? workspaces.find((w) => w.kind === "primary");
  if (!workspace?.seeded_at) return null;

  const { data: member, error } = await base
    .from("workspace_members")
    .select("staff:active_staff_id(*)")
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  if (error) throw new Error(`Database error ${error.code}: ${error.message}`);
  const staff = member?.staff as unknown as Tables<"staff"> | null;
  if (!staff) return null;

  const actor = { "x-actor": staff.id };
  return {
    db: clientFor(cookieStore, { ...actor, "x-actor-kind": "human" }),
    sys: (options = {}) =>
      clientFor(cookieStore, {
        ...actor,
        "x-system": "1",
        "x-actor-kind": options.actor ?? "human",
        ...(options.reason ? { "x-reason": Buffer.from(options.reason.slice(0, 500)).toString("base64") } : {}),
      }),
    userId,
    workspace,
    staff,
    role: staff.role as Role,
  };
});

/** For Route Handlers. Pass the permission the action needs. */
export async function requireContext(permission?: Permission): Promise<Ctx> {
  const ctx = await getContext();
  if (!ctx) throw new ApiError(401, "no_workspace", "Your session has ended. Reload the page to continue.");
  if (permission) authorize(ctx, permission);
  return ctx;
}

export function authorize(ctx: Ctx, permission: Permission) {
  if (!can(ctx.role, permission)) {
    throw new ApiError(403, "forbidden", `Your current role (${ctx.role.replace("_", " ")}) cannot do this. Switch role in the header.`);
  }
}

export async function clientIp() {
  const list = await headers();
  return list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

export async function rateLimit(db: Db, key: string, max: number, windowSeconds: number) {
  const { data, error } = await db.rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) throw new Error(`Rate limit check failed: ${error.message}`);
  if (!data) throw new ApiError(429, "rate_limited", "Too many requests. Please wait a while and try again.");
}
