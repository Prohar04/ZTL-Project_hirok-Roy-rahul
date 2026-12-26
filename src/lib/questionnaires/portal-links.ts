import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";

/** The raw token is returned once and never stored; only its hash is. */
export async function createPortalLink(ctx: Ctx, input: { vendorId: string; label: string; days: number }) {
  const db = ctx.sys();
  await must(db.from("vendors").select("id").eq("workspace_id", ctx.workspace.id).eq("id", input.vendorId).single());
  const token = randomBytes(32).toString("base64url");
  await must(db.from("portal_links").insert({
    workspace_id: ctx.workspace.id, vendor_id: input.vendorId, label: input.label,
    token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + input.days * 86_400_000).toISOString(), created_by: ctx.staff.id,
  }));
  return `/portal/${token}`;
}

export async function revokePortalLink(ctx: Ctx, id: string) {
  await must(ctx.sys().from("portal_links").update({ revoked_at: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id).eq("id", id).select("id").single());
}
