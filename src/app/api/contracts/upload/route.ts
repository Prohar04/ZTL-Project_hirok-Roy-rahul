import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { grantContractUpload } from "@/lib/contracts/service";
import { rateLimit, requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("contract.manage");
  const { fileName } = await parseJson(request, z.object({ fileName: z.string().min(1).max(200) }));
  await rateLimit(ctx.sys(), `contract-upload:${ctx.userId}`, 20, 3600);
  return grantContractUpload(ctx, fileName);
});
