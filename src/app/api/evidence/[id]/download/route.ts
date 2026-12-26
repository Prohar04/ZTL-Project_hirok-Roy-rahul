import { z } from "zod";

import { apiHandler } from "@/lib/api/server";
import { downloadUrl } from "@/lib/questionnaires/evidence";
import { requireContext } from "@/lib/tenancy/context";

export const GET = apiHandler(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext();
  return Response.redirect(await downloadUrl(ctx, z.uuid().parse((await params).id)), 302);
});
