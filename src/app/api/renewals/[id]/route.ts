import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { decideRenewal, decisions, recommendRenewal } from "@/lib/contracts/renewal";
import { must } from "@/lib/db";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 60;

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("assign"), ownerId: z.uuid() }),
  z.object({ action: z.literal("recommend") }),
  z.object({ action: z.literal("decide"), decision: z.enum(decisions), reason: z.string().trim().min(5, "Give a reason of at least a few words.").max(2000) }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("renewal.decide");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  const ws = ctx.workspace.id;
  await must(ctx.sys().from("renewals").select("id").eq("id", id).eq("workspace_id", ws).single());

  if (input.action === "decide") {
    await decideRenewal(ctx, id, input.decision, input.reason);
    return { message: "Decision proposed and sent for approval." };
  }
  if (input.action === "recommend") await recommendRenewal(ctx, id);
  else {
    await must(ctx.sys().from("renewals").update({ owner_id: input.ownerId }).eq("id", id).eq("workspace_id", ws));
    await must(ctx.sys().from("tasks").update({ assignee_id: input.ownerId }).eq("workspace_id", ws).eq("dedupe_key", `renewal:${id}`).eq("status", "open"));
  }
  return null;
});
