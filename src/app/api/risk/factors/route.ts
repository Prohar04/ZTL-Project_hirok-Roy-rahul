import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { factorKeys } from "@/lib/domain/factors";
import { addFactor, suggestFactors } from "@/lib/risk/factors";
import { requireContext } from "@/lib/tenancy/context";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("suggest"), vendorId: z.uuid() }),
  z.object({
    action: z.literal("add"), vendorId: z.uuid(), factor_key: z.enum(factorKeys), value: z.number().int().min(0).max(100),
    source: z.string().trim().min(3).max(200), expires_at: z.iso.date().nullish(),
  }),
]);

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("assessment.manage");
  const input = await parseJson(request, body);
  if (input.action === "suggest") {
    const { proposed, provider } = await suggestFactors(ctx, input.vendorId);
    return { message: proposed ? `${provider === "model" ? "AI" : "Rules engine"} proposed ${proposed} value(s) for review` : "Nothing new to propose" };
  }
  const { action, vendorId, ...value } = input;
  void action;
  await addFactor(ctx, vendorId, value);
  return null;
});
