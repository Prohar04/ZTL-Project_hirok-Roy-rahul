import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requestException } from "@/lib/risk/findings";
import { requireContext } from "@/lib/tenancy/context";

const body = z.object({ findingId: z.uuid(), rationale: z.string().trim().min(10).max(2000), expiresAt: z.iso.date(), acceptorId: z.uuid() });

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("exception.request");
  await requestException(ctx, await parseJson(request, body));
  return { message: "Exception sent to the named acceptor" };
});
