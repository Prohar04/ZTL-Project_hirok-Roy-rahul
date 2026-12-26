import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import {
  completeOffboarding,
  createAuditPack,
  offboardingEvidence,
  recordOffboardingEvidence,
  startOffboarding,
} from "@/lib/vendors/offboarding";

export const maxDuration = 60;

const text = z.string().trim().min(3, "Give a short description").max(2000);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reason: text }),
  z.object({
    action: z.literal("evidence"),
    type: z.enum(offboardingEvidence),
    summary: text,
    confirmed_by: z.string().trim().min(1).max(200),
  }),
  z.object({ action: z.literal("complete") }),
  z.object({ action: z.literal("audit_pack") }),
]);

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("vendor.offboard");
    const id = z.guid().parse((await params).id);
    const input = await parseJson(request, schema);
    if (input.action === "start") {
      await startOffboarding(ctx, id, input.reason);
      return { message: "Offboarding started" };
    }
    if (input.action === "evidence") {
      await recordOffboardingEvidence(ctx, id, input);
      return { message: "Evidence recorded" };
    }
    if (input.action === "complete") return completeOffboarding(ctx, id);
    await createAuditPack(ctx, id);
    return { message: "Audit pack drafted" };
  },
);
