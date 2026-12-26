import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { quoteInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, quoteInput);
  await must(ctx.sys().from("quotes").insert({
    workspace_id: ctx.workspace.id, vendor_id: input.vendorId, request_title: input.requestTitle, amount: input.amount,
    currency: input.currency, term_months: input.termMonths, valid_until: input.validUntil, notes: input.notes,
  }));
  return null;
});
