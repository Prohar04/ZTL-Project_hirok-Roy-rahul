import { checkBotId } from "botid/server";
import { cookies } from "next/headers";

import { ApiError } from "@/lib/api/error";
import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { seedWorkspace } from "@/lib/seed";
import { clientFor } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/tenancy/context";

export const maxDuration = 120;

const names = { primary: "Northwind Meridian Group", isolation: "Harbor Lane Clinics" } as const;

/** Creates the visitor's private demo workspaces for their anonymous session. Safe to call twice. */
export const POST = apiHandler(async () => {
  // Creating a workspace writes hundreds of rows, so automated clients are refused. Only Vercel can judge this.
  if (process.env.VERCEL && (await checkBotId()).isBot) throw new ApiError(403, "bot_detected", "Automated clients cannot create workspaces.");

  const cookieStore = await cookies();
  const base = clientFor(cookieStore);
  const { data } = await base.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) throw new ApiError(401, "no_session", "No session. Allow cookies for this site and reload.");

  await must(base.from("profiles").upsert({ user_id: userId, last_seen_at: new Date().toISOString() }));
  const existing = await must(base.from("workspaces").select("id, kind, seeded_at, created_at").eq("status", "active"));
  const ready = (kind: string) => existing.some((w) => w.kind === kind && w.seeded_at);
  if (ready("primary") && ready("isolation")) return { created: false };

  await rateLimit(base, `seed:${await clientIp()}`, Number(process.env.SEEDS_PER_IP_HOUR ?? 10), 3600);

  for (const stale of existing.filter((w) => !w.seeded_at)) {
    if (Date.now() - Date.parse(stale.created_at) < 90_000) {
      throw new ApiError(409, "seeding", "Your workspace is still being prepared. Wait a moment and reload.");
    }
    await must(base.from("workspaces").update({ status: "archived" }).eq("id", stale.id));
  }

  const seeder = clientFor(cookieStore, { "x-system": "1", "x-seed": "1", "x-actor-kind": "system" });
  for (const kind of ["primary", "isolation"] as const) {
    if (existing.some((w) => w.kind === kind && w.seeded_at)) continue;
    const workspace = await must(seeder.from("workspaces").insert({ owner_user_id: userId, kind, name: names[kind] }).select("*").single());
    await must(seeder.from("workspace_members").insert({ workspace_id: workspace.id, user_id: userId }));
    try {
      const staffId = await seedWorkspace(seeder, workspace);
      await must(seeder.from("workspace_members").update({ active_staff_id: staffId }).eq("workspace_id", workspace.id).eq("user_id", userId));
      await must(seeder.from("workspaces").update({ seeded_at: new Date().toISOString() }).eq("id", workspace.id));
    } catch (error) {
      // Archived so that "Try again" starts clean instead of waiting on a half-built workspace.
      const { error: archiveError } = await seeder.from("workspaces").update({ status: "archived" }).eq("id", workspace.id);
      if (archiveError) console.error("Could not archive the half-built workspace:", archiveError.message);
      throw error;
    }
  }
  return { created: true };
});
