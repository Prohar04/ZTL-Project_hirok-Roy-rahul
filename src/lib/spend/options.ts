import "server-only";

import { fetchAll } from "@/lib/analytics/queries";
import type { Ctx } from "@/lib/tenancy/context";

/** Every vendor of the workspace, by name, for pickers and labels. */
export const listVendors = (ctx: Ctx) =>
  fetchAll((a, b) => ctx.db.from("vendors").select("id, name, status, tier, category").eq("workspace_id", ctx.workspace.id).order("name").order("id").range(a, b));
