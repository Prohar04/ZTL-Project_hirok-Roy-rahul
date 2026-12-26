import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { assignQuestionnaire } from "@/lib/questionnaires/service";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("questionnaire.manage");
  const input = await parseJson(request, z.object({
    vendorId: z.uuid(), templateId: z.uuid().nullish(), dueInDays: z.number().int().min(1).max(365).nullish(),
  }));
  const id = await assignQuestionnaire(ctx, { vendorId: input.vendorId, templateId: input.templateId ?? undefined, dueInDays: input.dueInDays ?? undefined });
  return { href: `/app/questionnaires/${id}` };
});
