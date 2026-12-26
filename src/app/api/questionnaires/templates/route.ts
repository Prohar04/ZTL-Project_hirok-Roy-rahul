import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { createTemplate } from "@/lib/questionnaires/templates";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("questionnaire.manage");
  const input = await parseJson(request, z.object({
    name: z.string().trim().min(2).max(120), domain: z.string().trim().min(2).max(40), description: z.string().trim().max(500).nullable(),
  }));
  return { href: `/app/questionnaires/templates/${await createTemplate(ctx, input)}` };
});
