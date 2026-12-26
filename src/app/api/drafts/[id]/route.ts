import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { editDraft, simulateSend, submitDraft } from "@/lib/drafting/service";
import { requireContext } from "@/lib/tenancy/context";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(20_000) }),
  z.object({ action: z.literal("submit") }),
  z.object({ action: z.literal("send") }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("draft.create");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "edit") await editDraft(ctx, id, input.title, input.body);
  else if (input.action === "submit") await submitDraft(ctx, id);
  else {
    await simulateSend(ctx, id);
    return { message: "Marked as sent in simulation. Nothing was delivered." };
  }
  return null;
});
