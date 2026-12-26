import { z } from "zod";

import { apiHandler } from "@/lib/api/server";
import { revokePortalLink } from "@/lib/questionnaires/portal-links";
import { requireContext } from "@/lib/tenancy/context";

export const DELETE = apiHandler(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("portal.manage");
  await revokePortalLink(ctx, z.uuid().parse((await params).id));
  return { message: "Link revoked. It stops working immediately." };
});
