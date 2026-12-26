import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { evidenceDetails, registerUpload } from "@/lib/questionnaires/evidence";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 120;

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("evidence.manage");
  const input = await parseJson(request, evidenceDetails.extend({ vendorId: z.uuid(), path: z.string().max(200), fileName: z.string().min(1).max(200) }));
  await registerUpload(ctx, input);
  return { message: "Uploaded. The document is queued for reading." };
});
