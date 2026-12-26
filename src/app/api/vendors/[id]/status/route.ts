import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { authorize, requireContext } from "@/lib/tenancy/context";
import { changeStatus, getVendor } from "@/lib/vendors/onboarding";

const schema = z.object({
  to: z.string().max(40),
  reason: z.string().trim().min(3, "Give a short reason").max(500),
});

export const POST = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("vendor.transition");
    const id = z.guid().parse((await params).id);
    const { to, reason } = await parseJson(request, schema);
    // Cancelling an offboarding is as much an offboarding decision as starting one.
    if ((await getVendor(ctx, id)).status === "offboarding") authorize(ctx, "vendor.offboard");
    await changeStatus(ctx, id, to, reason);
    return { message: "Status updated" };
  },
);
