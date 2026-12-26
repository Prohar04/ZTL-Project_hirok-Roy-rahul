import { z } from "zod";

import { screenVendor } from "@/lib/adapters/screening";
import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("screening.decide");
  const { vendorId } = await parseJson(request, z.object({ vendorId: z.uuid() }));
  const { matches } = await screenVendor(ctx, vendorId);
  return { message: matches ? `${matches} possible match(es) to review (simulated list)` : "No match on the simulated list" };
});
