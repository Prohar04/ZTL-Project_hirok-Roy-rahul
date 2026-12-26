import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { decideAssessment, submitAssessment, updateAssessment } from "@/lib/risk/assessments";
import { draftFindings } from "@/lib/risk/findings";
import { domains } from "@/lib/risk/pure";
import { requireContext } from "@/lib/tenancy/context";

const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update"), scope: z.string().trim().max(2000).nullish(), domains: z.array(z.enum(domains)).min(1),
    control_effectiveness: z.number().int().min(0).max(100).nullish(), owner_id: z.uuid().nullish(), due_date: z.iso.date().nullish(),
  }),
  z.object({ action: z.literal("submit") }),
  z.object({ action: z.literal("draft_findings") }),
  z.object({
    action: z.literal("decide"), decision: z.enum(["accept", "accept_with_conditions", "reject"]),
    rationale: z.string().trim().min(5).max(2000), nextReviewDate: z.iso.date(),
  }),
]);

export const PATCH = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("assessment.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "draft_findings") {
    const { drafted, dropped, provider } = await draftFindings(ctx, id);
    const by = provider === "model" ? "AI" : "Rules engine";
    return { message: `${by} drafted ${drafted} finding(s)${dropped ? `; ${dropped} dropped (duplicate or unverifiable citation)` : ""}.` };
  }
  if (input.action === "submit") await submitAssessment(ctx, id);
  else if (input.action === "decide") await decideAssessment(ctx, id, input);
  else {
    const { action, ...edit } = input;
    void action;
    await updateAssessment(ctx, id, edit);
  }
  return null;
});
