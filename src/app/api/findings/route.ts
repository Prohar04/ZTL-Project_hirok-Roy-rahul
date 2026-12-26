import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { createFinding } from "@/lib/risk/findings";
import { domains, severities } from "@/lib/risk/pure";
import { requireContext } from "@/lib/tenancy/context";

const body = z.object({
  vendor_id: z.uuid(),
  assessment_id: z.uuid().nullish(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).nullish(),
  domain: z.enum(domains),
  severity: z.enum(severities),
  owner_id: z.uuid().nullish(),
  due_date: z.iso.date().nullish(),
});

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("finding.manage");
  return { id: await createFinding(ctx, await parseJson(request, body)) };
});
