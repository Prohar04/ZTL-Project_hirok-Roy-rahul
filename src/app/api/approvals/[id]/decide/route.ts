import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import { decideApproval } from "@/lib/workflow/approvals";

export const maxDuration = 60;

const schema = z.object({
  approve: z.boolean(),
  comment: z.string().trim().max(1000).nullable().default(null),
  conditions: z.string().trim().max(1000).nullable().default(null),
});

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("approval.decide");
    const { approve, comment, conditions } = await parseJson(request, schema);
    if (!approve && !comment)
      throw new ApiError(400, "reason_required", "Give a reason for rejecting.");
    const status = await decideApproval(
      ctx,
      z.guid().parse((await params).id),
      approve,
      comment ?? "",
      approve ? (conditions ?? "") : "",
    );
    return {
      message:
        status === "pending"
          ? "Recorded. The next step is now open."
          : `Request ${status.replaceAll("_", " ")}.`,
    };
  },
);
