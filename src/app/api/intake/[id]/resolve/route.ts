import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import { resolveIntake } from "@/lib/vendors/intake";

export const maxDuration = 60;

const schema = z.object({
  choice: z.enum(["continue", "link"]),
  reason: z.string().trim().min(3, "Give a short reason").max(500),
  vendor_id: z.guid().nullable().default(null),
});

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("vendor.edit");
    const { choice, reason, vendor_id } = await parseJson(request, schema);
    return resolveIntake(ctx, z.guid().parse((await params).id), choice, reason, vendor_id);
  },
);
