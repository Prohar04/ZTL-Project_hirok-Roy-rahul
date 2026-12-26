import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { rateInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, rateInput);
  if (input.currency === ctx.workspace.base_currency) throw new ApiError(400, "base_currency", "The base currency needs no rate.");
  if (input.date > today(ctx.workspace.timezone)) throw new ApiError(400, "future_date", "A rate cannot be dated in the future.");
  await must(ctx.sys().from("exchange_rates").upsert(
    { workspace_id: ctx.workspace.id, currency: input.currency, rate_to_base: input.rate, rate_date: input.date },
    { onConflict: "workspace_id,currency,rate_date" },
  ));
  return null;
});
