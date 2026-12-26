import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { rateLimit, requireContext } from "@/lib/tenancy/context";
import { importVendors } from "@/lib/vendors/intake";

export const maxDuration = 60;

const schema = z.object({ csv: z.string().max(200_000, "The file is too large") });

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("vendor.edit");
  await rateLimit(ctx.sys(), `import:${ctx.userId}`, 10, 3600);
  return importVendors(ctx, (await parseJson(request, schema)).csv);
});
