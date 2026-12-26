import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler } from "@/lib/api/server";
import { must } from "@/lib/db";
import { normalise, verifySignature } from "@/lib/monitoring/events";
import { ingestEvent } from "@/lib/monitoring/pipeline";
import { adminClient } from "@/lib/supabase/admin";
import { rateLimit, type Ctx } from "@/lib/tenancy/context";

export const maxDuration = 60;

/**
 * Signed provider deliveries: `x-vendoros-signature: sha256=<hex HMAC of the raw body>`.
 * There is no visitor, so this trusted job uses the service role with every query scoped to the workspace.
 */
export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ workspaceId: string }> }) => {
  const secret = process.env.WEBHOOK_SECRET;
  const admin = adminClient();
  if (!secret || !admin) throw new ApiError(503, "not_configured", "Webhooks are not configured: set WEBHOOK_SECRET and SUPABASE_SECRET_KEY.");

  if (Number(request.headers.get("content-length") ?? 0) > 20_000) throw new ApiError(413, "too_large", "Payload too large.");
  const raw = await request.text();
  if (raw.length > 20_000) throw new ApiError(413, "too_large", "Payload too large.");
  if (!verifySignature(raw, request.headers.get("x-vendoros-signature"), secret)) throw new ApiError(401, "bad_signature", "Signature check failed.");

  let event;
  try {
    event = normalise(JSON.parse(raw));
  } catch {
    throw new ApiError(400, "invalid_input", "The payload is missing required fields.");
  }

  const id = z.uuid().safeParse((await params).workspaceId);
  const found = id.success ? await must(admin.from("workspaces").select("*").eq("id", id.data).eq("status", "active")) : [];
  const workspace = found[0];
  if (!workspace) throw new ApiError(404, "not_found", "Unknown workspace.");
  await rateLimit(admin, `webhook:${workspace.id}`, 120, 3600);
  const staff = await must(admin.from("staff").select("*").eq("workspace_id", workspace.id).eq("role", "owner").limit(1).single());
  const ctx: Ctx = { db: admin, sys: () => admin, userId: workspace.owner_user_id, workspace, staff, role: "owner" };
  return ingestEvent(ctx, event, false);
});
