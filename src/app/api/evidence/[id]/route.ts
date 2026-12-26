import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { evidenceDetails, rejectEvidence, retryProcessing, verifyEvidence } from "@/lib/questionnaires/evidence";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 120;

const body = z.discriminatedUnion("action", [
  evidenceDetails.extend({ action: z.literal("verify") }),
  z.object({ action: z.literal("reject") }),
  z.object({ action: z.literal("retry") }),
]);

export const POST = apiHandler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("evidence.manage");
  const id = z.uuid().parse((await params).id);
  const input = await parseJson(request, body);
  if (input.action === "verify") {
    const factors = await verifyEvidence(ctx, id, input);
    return { message: factors ? `Verified. ${factors} risk factor(s) updated and the score recalculated.` : "Verified. No risk factor uses this type of evidence." };
  }
  if (input.action === "reject") {
    await rejectEvidence(ctx, id);
    return { message: "Rejected." };
  }
  await retryProcessing(ctx, id);
  return { message: "Queued for another attempt." };
});
