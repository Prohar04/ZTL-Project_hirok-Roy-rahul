import "server-only";

import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";

import { requireAdapter } from "./index";

/** Simulation: an invented watchlist. No real list or provider is consulted. */
const watchlist = ["Volkov Meridian Trading", "Blackreef Logistics Holdings", "Orsk Component Exports", "Calder Shadow Finance"];
const LIST = "Simulated Consolidated Sanctions List";

const tokens = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3);

export function screenEntity(name: string) {
  const own = tokens(name);
  return watchlist.flatMap((entry) => {
    const listed = tokens(entry);
    const shared = listed.filter((t) => own.includes(t)).length;
    const score = shared / listed.length;
    return score >= 0.3 ? [{ list_name: LIST, matched_name: entry, score: Math.round(score * 1000) / 1000 }] : [];
  });
}

export function getMatches(db: Ctx["db"], vendorId: string) {
  return must(db.from("screening_matches").select("*").eq("vendor_id", vendorId).order("created_at", { ascending: false }));
}

/** Screens a vendor and records possible matches (never confirmed automatically). Owned by the risk module. */
export async function screenVendor(ctx: Ctx, vendorId: string): Promise<{ matches: number }> {
  await requireAdapter(ctx, "screening");
  const db = ctx.sys({ actor: "system" });
  const vendor = await must(db.from("vendors").select("name, legal_name").eq("id", vendorId).eq("workspace_id", ctx.workspace.id).single());
  const found = [...screenEntity(vendor.name), ...screenEntity(vendor.legal_name ?? "")];
  const known = await getMatches(db, vendorId);
  const fresh = found.filter((match, i) => found.findIndex((m) => m.matched_name === match.matched_name) === i && !known.some((k) => k.matched_name === match.matched_name));
  if (fresh.length) {
    await must(db.from("screening_matches").insert(fresh.map((match) => ({ ...match, workspace_id: ctx.workspace.id, vendor_id: vendorId }))));
  }
  return { matches: found.length };
}
