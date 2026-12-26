import { apiHandler, parseJson } from "@/lib/api/server";
import { recordInvoices, summarise } from "@/lib/spend/invoices";
import { invoiceInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, invoiceInput);
  return { message: summarise(await recordInvoices(ctx, [input], "manual")) };
});
