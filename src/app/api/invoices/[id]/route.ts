import { z } from "zod";

import { apiHandler } from "@/lib/api/server";
import { clearDuplicate } from "@/lib/spend/invoices";
import { requireContext } from "@/lib/tenancy/context";

/** Confirms that a suspected duplicate is a real invoice. */
export const PATCH = apiHandler(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireContext("spend.manage");
  await clearDuplicate(ctx, z.uuid().parse((await params).id));
  return { message: "Counted as spend." };
});
