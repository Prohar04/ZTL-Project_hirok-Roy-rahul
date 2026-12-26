import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { newVersion } from "@/lib/questionnaires/templates";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("questionnaire.manage");
  const { templateId } = await parseJson(request, z.object({ templateId: z.uuid() }));
  await newVersion(ctx, templateId);
  return { message: "Draft version ready." };
});
