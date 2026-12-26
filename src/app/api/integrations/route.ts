import { z } from "zod";

import { aiConfig } from "@/lib/ai/model";
import { adapterKeys, adapterMode } from "@/lib/adapters";
import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

/** Health check, or connect and disconnect the simulator. Health never makes a paid call. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("integration.manage");
  const { adapter, action } = await parseJson(request, z.object({ adapter: z.enum(adapterKeys), action: z.enum(["health", "connect", "disconnect"]) }));
  if (adapter === "ai" && action !== "health") throw new ApiError(400, "not_supported", "Use Pause all AI in the Autonomy Center to stop AI use.");
  const mode = action === "health" ? await adapterMode(ctx, adapter) : action === "connect" ? "simulation" : "disconnected";
  let error: string | null = mode === "disconnected" ? "Disconnected by a workspace owner." : null;
  if (!error && adapter === "ai" && !aiConfig()) error = "No model credentials, or AI is disabled by the operator. Rules are used instead.";
  await must(
    ctx.sys().from("integration_accounts").upsert(
      { workspace_id: ctx.workspace.id, adapter, mode, last_error: error, ...(action === "health" ? { last_health_at: new Date().toISOString() } : {}) },
      { onConflict: "workspace_id,adapter" },
    ),
  );
  if (action === "disconnect") return { message: "Disconnected" };
  if (action === "connect") return { message: "Reconnected in simulation" };
  return { message: error ?? (adapter === "ai" ? "Model is configured" : "Simulator responded") };
});
