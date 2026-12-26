import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { createPortalLink } from "@/lib/questionnaires/portal-links";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("portal.manage");
  const input = await parseJson(request, z.object({ vendorId: z.uuid(), label: z.string().trim().min(1).max(80), days: z.number().int().min(1).max(90) }));
  return { path: await createPortalLink(ctx, input) };
});
