import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { draftKinds } from "@/lib/drafting/kinds";
import { createDraft } from "@/lib/drafting/service";
import { requireContext } from "@/lib/tenancy/context";

export const maxDuration = 60;

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("draft.create");
  const input = await parseJson(request, z.object({
    kind: z.enum(draftKinds),
    vendorId: z.uuid().nullish(),
    renewalId: z.uuid().nullish(),
    vendorIds: z.array(z.uuid()).max(5).optional(),
    instructions: z.string().trim().max(1000).nullish(),
  }));
  const id = await createDraft(ctx, {
    kind: input.kind,
    vendorId: input.vendorId ?? undefined,
    renewalId: input.renewalId ?? undefined,
    vendorIds: input.vendorIds,
    instructions: input.instructions ?? undefined,
  });
  return { href: `/app/reports/${id}`, message: "Draft created. Review it before it goes anywhere." };
});
