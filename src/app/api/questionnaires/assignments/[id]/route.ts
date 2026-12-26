import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { prefillAssignment } from "@/lib/questionnaires/prefill";
import { acceptAssignment, sendReminder, setDueDate } from "@/lib/questionnaires/service";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 120;

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("remind") }),
  z.object({ action: z.literal("accept") }),
  z.object({ action: z.literal("prefill") }),
  z.object({ action: z.literal("due"), dueDate: z.iso.date() }),
]);

export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("questionnaire.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "remind") return sendReminder(ctx, id);
  if (input.action === "accept") {
    await acceptAssignment(ctx, id);
    return { message: "Questionnaire accepted." };
  }
  if (input.action === "due") {
    await setDueDate(ctx, id, input.dueDate);
    return { message: "Due date changed." };
  }
  const proposed = await prefillAssignment(ctx, id);
  return { message: proposed ? `${proposed} answer(s) proposed from evidence.` : "No new answers found in the evidence on file." };
});
