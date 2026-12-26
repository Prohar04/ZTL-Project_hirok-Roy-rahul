import { createHash, timingSafeEqual } from "node:crypto";

import { ApiError } from "@/lib/api/error";
import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { drainJobs } from "@/lib/jobs/run";
import { adminClient } from "@/lib/supabase/admin";
import { anonymousClient } from "@/lib/supabase/anonymous";
import type { Ctx } from "@/lib/tenancy/context";

export const maxDuration = 300;

const IDLE_DAYS = 30;
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Jobs left behind by visitors who did not come back (for example a vendor's upload). */
async function drainWaitingJobs(admin: NonNullable<ReturnType<typeof adminClient>>) {
  const waiting = await must(admin.from("outbox_jobs").select("workspace_id").in("status", ["queued", "failed"]).lt("attempts", 3).limit(100));
  let processed = 0;
  // shortcut: at most 10 workspaces a run; raise it, or run more often than daily, if a backlog builds.
  for (const id of [...new Set(waiting.map((job) => job.workspace_id))].slice(0, 10)) {
    const workspace = await must(admin.from("workspaces").select("*").eq("id", id).single());
    const staff = await must(admin.from("staff").select("*").eq("workspace_id", id).eq("role", "owner").limit(1).single());
    const ctx: Ctx = { db: admin, sys: () => admin, userId: workspace.owner_user_id, workspace, staff, role: "owner" };
    processed += await drainJobs(ctx);
  }
  return processed;
}

/** Runs once a day from Vercel Cron, which sends `Authorization: Bearer $CRON_SECRET`. */
export const GET = apiHandler(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new ApiError(503, "not_configured", "CRON_SECRET is not set.");
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    throw new ApiError(401, "unauthorised", "Not allowed.");
  }

  const app = anonymousClient();
  const checks = await must(app.rpc("run_scheduled_checks", {}));

  // Without the secret key the files could not be removed, so nothing is purged.
  const admin = adminClient();
  if (!admin) return { checks, purge: "skipped: SUPABASE_SECRET_KEY is not set", jobs: 0 };

  const purged = (await must(app.rpc("purge_abandoned", { p_days: IDLE_DAYS }))) as { users_removed: number; files: string[] };
  for (let i = 0; i < purged.files.length; i += 100) {
    await must(admin.storage.from("documents").remove(purged.files.slice(i, i + 100)));
  }
  return { checks, usersRemoved: purged.users_removed, filesRemoved: purged.files.length, jobs: await drainWaitingJobs(admin) };
});
