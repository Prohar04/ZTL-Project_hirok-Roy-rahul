import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { startAssessment } from "@/lib/risk/assessments";
import { requireContext } from "@/lib/tenancy/context";

const body = z.object({
  vendorId: z.uuid(),
  title: z.string().trim().min(1).max(160),
  trigger: z.enum(["onboarding", "schedule", "renewal", "material_change", "monitoring_event", "manual"]),
  dueInDays: z.number().int().min(1).max(365).nullish(),
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("assessment.manage");
  const input = await parseJson(request, body);
  const id = await startAssessment(ctx, { ...input, dueInDays: input.dueInDays ?? undefined });
  return { href: `/app/assessments/${id}`, message: "Assessment open" };
});
