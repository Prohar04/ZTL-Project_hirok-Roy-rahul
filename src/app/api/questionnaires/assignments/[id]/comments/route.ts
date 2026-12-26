import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { addComment } from "@/lib/questionnaires/service";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("questionnaire.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, z.object({ body: z.string().trim().min(1).max(4000), questionId: z.uuid().nullish(), clarification: z.boolean().nullish() }));
  await addComment(ctx, id, { body: input.body, questionId: input.questionId, clarification: input.clarification ?? false });
  return { message: input.clarification ? "Clarification requested. The vendor can edit again." : "Comment added." };
});
