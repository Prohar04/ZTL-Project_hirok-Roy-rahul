import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import { submitForApproval } from "@/lib/vendors/onboarding";

const schema = z.object({ note: z.string().trim().max(500).nullable().default(null) });

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ vendorId: string }> }) => {
    const ctx = await requireContext("vendor.transition");
    const { note } = await parseJson(request, schema);
    await submitForApproval(ctx, (await params).vendorId, note ?? "");
    return {
      message: "Submitted for approval. Someone other than you must decide it, in My Tasks.",
    };
  },
);
