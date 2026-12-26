import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { reviewSuggestion } from "@/lib/questionnaires/service";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("questionnaire.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, z.object({ questionId: z.uuid(), accept: z.boolean() }));
  await reviewSuggestion(ctx, id, input.questionId, input.accept);
  return { message: input.accept ? "Suggestion accepted." : "Suggestion rejected." };
});
